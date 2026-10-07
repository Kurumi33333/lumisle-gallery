import React, { useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'

function createStackedBook(scene, bookName, yOffset, yRotation, xOffset = 0, zOffset = 0) {
  const node = scene.getObjectByName(bookName)
  if (!node) return null

  const bookClone = node.clone()
  bookClone.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true
      child.receiveShadow = true
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material]
        mats.forEach((m) => {
          ;['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach((key) => {
            if (m[key]) m[key].anisotropy = 16
          })
        })
      }
    }
  })

  // Center the book mesh locally
  const origBox = new THREE.Box3().setFromObject(bookClone)
  const origCenter = new THREE.Vector3()
  origBox.getCenter(origCenter)

  const centerGroup = new THREE.Group()
  bookClone.position.sub(origCenter)
  centerGroup.add(bookClone)

  // Rotate book so front cover faces UP (+Y) and spine faces outward (+Z)
  const rotGroup = new THREE.Group()
  rotGroup.rotation.set(0, 0, -Math.PI / 2)
  rotGroup.add(centerGroup)

  // Outer group with stack height and natural casual rotation
  const outer = new THREE.Group()
  outer.position.set(xOffset, yOffset, zOffset)
  outer.rotation.set(0, yRotation, 0)
  outer.add(rotGroup)

  return outer
}

export function VintageBook({
  position = [-3.8, -0.195, -1.1],
  rotation = [0, 0.22, 0],
  scale = 6.4,
  ...props
}) {
  const { scene } = useGLTF('/models/books/book_encyclopedia_set_01_1k.gltf')

  const bookStack = useMemo(() => {
    const stack = new THREE.Group()

    // 1. Bottom Volume (book01)
    const book1 = createStackedBook(scene, 'book_encyclopedia_set_01_book01', 0.019, -0.12, 0, 0)
    if (book1) stack.add(book1)

    // 2. Middle Volume (book04)
    const book2 = createStackedBook(scene, 'book_encyclopedia_set_01_book04', 0.055, 0.08, 0.01, -0.01)
    if (book2) stack.add(book2)

    // 3. Top Volume (book08)
    const book3 = createStackedBook(scene, 'book_encyclopedia_set_01_book08', 0.089, -0.04, -0.015, 0.012)
    if (book3) stack.add(book3)

    return stack
  }, [scene])

  return (
    <primitive
      object={bookStack}
      position={position}
      rotation={rotation}
      scale={scale}
      {...props}
    />
  )
}

useGLTF.preload('/models/books/book_encyclopedia_set_01_1k.gltf')
