import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { easing } from 'maath'
import {
  PAGE_SEGMENTS,
  SEGMENT_WIDTH,
  pageEdgeMaterials,
  skinnedPageGeometry,
  insideCurveStrength,
  outsideCurveStrength,
  turningCurveStrength,
  easingFactor,
  easingFactorFold,
  degToRad,
} from '../../constants/book'

export function Page({ number, totalPages, frontTexture, backTexture, page, opened, bookClosed, setPage }) {
  const group = useRef()
  const turnedAt = useRef(0)
  const lastOpened = useRef(opened)
  const skinnedMeshRef = useRef()

  const manualSkinnedMesh = useMemo(() => {
    const bones = []
    for (let i = 0; i <= PAGE_SEGMENTS; i++) {
      const bone = new THREE.Bone()
      bones.push(bone)
      if (i === 0) {
        bone.position.x = 0
      } else {
        bone.position.x = SEGMENT_WIDTH
      }
      if (i > 0) {
        bones[i - 1].add(bone)
      }
    }
    const skeleton = new THREE.Skeleton(bones)

    const materials = [
      ...pageEdgeMaterials,
      new THREE.MeshPhysicalMaterial({
        color: '#ede0c8',
        map: frontTexture,
        roughness: 0.82,
        sheen: 0.65,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color('#fff5e0'),
        clearcoat: 0.0,
        side: THREE.FrontSide,
      }),
      new THREE.MeshPhysicalMaterial({
        color: '#ede0c8',
        map: backTexture,
        roughness: 0.82,
        sheen: 0.65,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color('#fff5e0'),
        clearcoat: 0.0,
        side: THREE.FrontSide,
      }),
    ]

    const mesh = new THREE.SkinnedMesh(skinnedPageGeometry.clone(), materials)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.add(skeleton.bones[0])
    mesh.bind(skeleton)
    return mesh
  }, [frontTexture, backTexture])

  useEffect(() => {
    if (skinnedMeshRef.current) {
      if (frontTexture) {
        skinnedMeshRef.current.material[4].map = frontTexture
        skinnedMeshRef.current.material[4].needsUpdate = true
      }
      if (backTexture) {
        skinnedMeshRef.current.material[5].map = backTexture
        skinnedMeshRef.current.material[5].needsUpdate = true
      }
    }
  }, [frontTexture, backTexture])

  useFrame((_, delta) => {
    if (!skinnedMeshRef.current || !group.current) return

    if (lastOpened.current !== opened) {
      turnedAt.current = Date.now()
      lastOpened.current = opened
    }

    let turningTime = Math.min(400, Date.now() - turnedAt.current) / 400
    turningTime = Math.sin(turningTime * Math.PI)

    let targetRotation = opened ? -Math.PI / 2 : Math.PI / 2
    if (!bookClosed) {
      targetRotation += degToRad(number * 0.8)
    }

    const bones = skinnedMeshRef.current.skeleton.bones
    for (let i = 0; i < bones.length; i++) {
      const target = i === 0 ? group.current : bones[i]

      const insideCurveIntensity = i < 8 ? Math.sin(i * 0.2 + 0.25) : 0
      const outsideCurveIntensity = i >= 8 ? Math.cos(i * 0.3 + 0.09) : 0
      const turningIntensity = Math.sin(i * Math.PI * (1 / bones.length)) * turningTime

      let rotationAngle =
        insideCurveStrength * insideCurveIntensity * targetRotation -
        outsideCurveStrength * outsideCurveIntensity * targetRotation +
        turningCurveStrength * turningIntensity * targetRotation

      let foldRotationAngle = degToRad(Math.sign(targetRotation) * 2.5)

      if (bookClosed) {
        if (i === 0) {
          rotationAngle = targetRotation
          foldRotationAngle = 0
        } else {
          rotationAngle = 0
          foldRotationAngle = 0
        }
      }

      easing.dampAngle(
        target.rotation,
        'y',
        rotationAngle,
        easingFactor,
        delta
      )

      const foldIntensity =
        i > 7 ? Math.sin((i / bones.length) * Math.PI) * turningTime : 0

      easing.dampAngle(
        target.rotation,
        'x',
        foldRotationAngle * foldIntensity,
        easingFactorFold,
        delta
      )
    }
  })

  return (
    <group
      ref={group}
      onClick={(e) => {
        e.stopPropagation()
        if (setPage) setPage(opened ? number : number + 1)
      }}
      onPointerEnter={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
      }}
      onPointerLeave={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      <primitive
        object={manualSkinnedMesh}
        ref={skinnedMeshRef}
        position-z={-number * 0.003 + page * 0.003}
      />
    </group>
  )
}
