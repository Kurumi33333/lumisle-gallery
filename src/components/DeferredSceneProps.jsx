import React, { useMemo } from 'react'
import * as THREE from 'three'
import { useTexture, useGLTF } from '@react-three/drei'

// Loads only after the hero book has mounted. Keeping this component inside its
// own Suspense boundary prevents ancillary props from blocking the book.
export function DeferredSceneProps({
  cameraRigRef, bookStackRigRef, penLetterRigRef, candleRigRef, plantRigRef,
  setSelectedTarget,
}) {
  const [leatherNor, leatherRough] = useTexture([
    '/textures/pbr_leather/leather_nor_gl_2k.jpg',
    '/textures/pbr_leather/leather_rough_2k.jpg',
  ])

  useMemo(() => {
    for (const t of [leatherNor, leatherRough]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(4.5, 4.5)
      t.anisotropy = 16
    }
  }, [leatherNor, leatherRough])

  // 2. Calibrated Background & Foreground Props (Separated into independent interactive models)
  const { scene: propsScene } = useGLTF('/models/scene_props_calibrated.glb')

  const propsParts = useMemo(() => {
    const clone = propsScene.clone(true)
    clone.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true
        o.receiveShadow = true
      }
    })

    // Extract individual objects and center them relative to their rig origins
    const camera = clone.getObjectByName('Camera_01')
    if (camera) camera.position.set(0, 0, 0)

    const bookA = clone.getObjectByName('Book_A')
    const bookB = clone.getObjectByName('Book_B')
    const bookC = clone.getObjectByName('Book_C')
    // Relative to stack origin [-195, 25, 190]
    if (bookA) bookA.position.set(0, 0.0174 - 0.042, -0.002)
    if (bookB) bookB.position.set(0.012, 0.0448 - 0.042, 0.006)
    if (bookC) bookC.position.set(-0.005, 0.0635 - 0.042, -0.006)

    // Upgrade Encyclopedia BookStack materials from flat plastic to antique leather-bound volumes
    const enhanceBook = (bookMesh, coverTint, roughnessVal) => {
      if (!bookMesh) return
      bookMesh.traverse((child) => {
        if (!child.isMesh) return
        const materials = Array.isArray(child.material) ? child.material : [child.material]
        materials.forEach((mat) => {
          if (!mat) return
          if (mat.name && mat.name.includes('paper')) {
            // Aged parchment paper block edges
            mat.color = new THREE.Color('#d6c7b2')
            mat.roughness = 0.90
          } else {
            // High-end leather cover with micro-relief grain and authentic antique patina
            mat.normalMap = leatherNor
            mat.normalScale = new THREE.Vector2(0.35, 0.35)
            mat.roughness = roughnessVal
            mat.color = new THREE.Color(coverTint)
          }
        })
      })
    }

    enhanceBook(bookA, '#f2dbc5', 0.50) // Top book: warm tan/amber leather with embossed gold
    enhanceBook(bookB, '#d4aba0', 0.52) // Middle book: deep antique oxblood burgundy
    enhanceBook(bookC, '#b5a190', 0.55) // Bottom book: dark antique espresso leather

    const letter = clone.getObjectByName('Parchment_Letter')
    const pen = clone.getObjectByName('stationery_supplies_pen_fancy')
    // Relative to pen-letter origin [-200, 3, 192]
    if (letter) letter.position.set(-0.010, -0.0022, 0.008)
    if (pen) pen.position.set(0.010, 0.002, -0.007)

    const candle = clone.getObjectByName('brass_candleholder_01')
    if (candle) candle.position.set(0, 0, 0)

    const leaves = clone.getObjectByName('potted_plant_01_leaves')
    const stem = clone.getObjectByName('potted_plant_01_stem')
    if (leaves) leaves.position.set(0, 0, 0)
    if (stem) stem.position.set(0, 0, 0)

    // Harmonize background plant leaves to warm organic olive tones matching golden hour atmosphere
    if (leaves) {
      leaves.traverse((child) => {
        if (child.isMesh && child.material) {
          child.material.color = new THREE.Color('#94a87a')
          child.material.roughness = 0.65
        }
      })
    }
    if (stem) {
      stem.traverse((child) => {
        if (child.isMesh && child.material) {
          child.material.color = new THREE.Color('#584432')
          child.material.roughness = 0.78
        }
      })
    }

    return { camera, bookA, bookB, bookC, letter, pen, candle, leaves, stem }
  }, [propsScene, leatherNor, leatherRough])

  return (
    <>
      {/* 2. Vintage Camera */}
      <group
        ref={cameraRigRef}
        name="CameraRig"
        onClick={(e) => {
          e.stopPropagation()
          setSelectedTarget?.('camera')
        }}
      >
        {propsParts.camera && <primitive object={propsParts.camera} />}
      </group>

      {/* 3. Encyclopedia Book Stack */}
      <group
        ref={bookStackRigRef}
        name="BookStackRig"
        onClick={(e) => {
          e.stopPropagation()
          setSelectedTarget?.('bookStack')
        }}
      >
        {propsParts.bookA && <primitive object={propsParts.bookA} />}
        {propsParts.bookB && <primitive object={propsParts.bookB} />}
        {propsParts.bookC && <primitive object={propsParts.bookC} />}
      </group>

      {/* 4. Parchment Manuscript & Fountain Pen */}
      <group
        ref={penLetterRigRef}
        name="PenLetterRig"
        onClick={(e) => {
          e.stopPropagation()
          setSelectedTarget?.('penLetter')
        }}
      >
        {propsParts.letter && <primitive object={propsParts.letter} />}
        {propsParts.pen && <primitive object={propsParts.pen} />}
      </group>

      {/* 5. Brass Candleholder */}
      <group
        ref={candleRigRef}
        name="CandleRig"
        onClick={(e) => {
          e.stopPropagation()
          setSelectedTarget?.('candle')
        }}
      >
        {propsParts.candle && <primitive object={propsParts.candle} />}
      </group>

      {/* 6. Potted Olive Plant */}
      <group
        ref={plantRigRef}
        name="PlantRig"
        onClick={(e) => {
          e.stopPropagation()
          setSelectedTarget?.('plant')
        }}
      >
        {propsParts.leaves && <primitive object={propsParts.leaves} />}
        {propsParts.stem && <primitive object={propsParts.stem} />}
      </group>

    </>
  )
}
