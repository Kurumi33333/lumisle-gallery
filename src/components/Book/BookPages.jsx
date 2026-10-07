import React, { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'
import { StaticPage } from './StaticPage'
import { TurningPage } from './TurningPage'

useTexture.preload('/textures/page-left.jpg')
useTexture.preload('/textures/page-right.jpg')
useTexture.preload('/textures/page-turn.jpg')
useTexture.preload('/textures/couple.jpg')

function createBackPageTexture(sourceImage) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 2728
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Base warm archival cream paper
  ctx.fillStyle = '#faf4e8'
  ctx.fillRect(0, 0, 2048, 2728)

  // Paper edge vignette & aged golden warmth
  const grad = ctx.createRadialGradient(1024, 1364, 600, 1024, 1364, 1700)
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.4)')
  grad.addColorStop(0.6, 'rgba(242, 228, 204, 0.2)')
  grad.addColorStop(1, 'rgba(216, 194, 160, 0.55)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 2048, 2728)

  // Double gold hairline museum rules
  ctx.strokeStyle = 'rgba(175, 142, 98, 0.40)'
  ctx.lineWidth = 3
  ctx.strokeRect(110, 110, 1828, 2508)

  ctx.strokeStyle = 'rgba(175, 142, 98, 0.22)'
  ctx.lineWidth = 1.2
  ctx.strokeRect(124, 124, 1800, 2480)

  // Top Archive Header
  ctx.textAlign = 'center'
  ctx.font = '500 28px "Inter", sans-serif'
  ctx.fillStyle = 'rgba(145, 115, 82, 0.85)'
  ctx.fillText('LUMISLE HEIRLOOM COLLECTION  ·  VOL. II', 1024, 210)

  // Center Photo Mount Matting
  const matX = 220
  const matY = 300
  const matW = 1608
  const matH = 1580

  // Photo Matting Drop Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.09)'
  ctx.fillRect(matX + 10, matY + 10, matW, matH)

  // Inner Photo Matting (Pure Cream Museum Board)
  ctx.fillStyle = '#fffdf9'
  ctx.fillRect(matX, matY, matW, matH)

  // Matting bevel border
  ctx.strokeStyle = 'rgba(195, 175, 145, 0.35)'
  ctx.lineWidth = 2
  ctx.strokeRect(matX, matY, matW, matH)

  // Inner Photo Window
  const photoInset = 36
  const photoX = matX + photoInset
  const photoY = matY + photoInset
  const photoW = matW - photoInset * 2
  const photoH = matH - photoInset * 2

  if (sourceImage) {
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(sourceImage, photoX, photoY, photoW, photoH)

    // Warm sepia tone overlay on photo to enhance vintage heirloom character
    ctx.fillStyle = 'rgba(180, 140, 95, 0.08)'
    ctx.fillRect(photoX, photoY, photoW, photoH)

    // Soft photo edge vignette
    const pGrad = ctx.createRadialGradient(
      photoX + photoW / 2, photoY + photoH / 2, photoW * 0.35,
      photoX + photoW / 2, photoY + photoH / 2, photoW * 0.75
    )
    pGrad.addColorStop(0, 'rgba(0,0,0,0)')
    pGrad.addColorStop(1, 'rgba(25, 12, 6, 0.28)')
    ctx.fillStyle = pGrad
    ctx.fillRect(photoX, photoY, photoW, photoH)
  }

  // Thin inner photo frame
  ctx.strokeStyle = 'rgba(110, 85, 55, 0.35)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(photoX, photoY, photoW, photoH)

  // Editorial Typography Beneath Photo
  ctx.textAlign = 'center'

  // Subtitle
  ctx.font = '500 30px "Inter", sans-serif'
  ctx.fillStyle = 'rgba(150, 118, 85, 0.85)'
  ctx.fillText('FLORENCE  ·  AUTUMN 1984', 1024, 2040)

  // Main Title in Cormorant Garamond Serif
  ctx.font = 'italic 64px "Cormorant Garamond", Georgia, serif'
  ctx.fillStyle = 'rgba(42, 24, 14, 0.94)'
  ctx.fillText('The Promenade Along the Arno', 1024, 2130)

  // Descriptive Caption
  ctx.font = '400 32px "Cormorant Garamond", Georgia, serif'
  ctx.fillStyle = 'rgba(92, 72, 52, 0.80)'
  ctx.fillText('Original 35mm silver gelatin print, preserved in archival cotton mount.', 1024, 2200)

  // Decorative divider
  ctx.strokeStyle = 'rgba(185, 150, 105, 0.38)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(824, 2260)
  ctx.lineTo(1224, 2260)
  ctx.stroke()

  // Plate text & Page Number
  ctx.font = 'italic 26px "Cormorant Garamond", Georgia, serif'
  ctx.fillStyle = 'rgba(140, 110, 80, 0.70)'
  ctx.fillText('Plate IX', 1024, 2330)

  ctx.font = '500 32px "Cormorant Garamond", Georgia, serif'
  ctx.fillStyle = 'rgba(125, 95, 65, 0.75)'
  ctx.fillText('9', 1024, 2520)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.generateMipmaps = true
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.magFilter = THREE.LinearFilter
  texture.anisotropy = 16
  texture.needsUpdate = true
  return texture
}

export function BookPages({ page, setPage }) {
  const [pageLeftTex, pageRightTex, pageTurnTex, coupleTex] = useTexture([
    '/textures/page-left.jpg',
    '/textures/page-right.jpg',
    '/textures/page-turn.jpg',
    '/textures/couple.jpg',
  ])

  useEffect(() => {
    for (const t of [pageLeftTex, pageRightTex, pageTurnTex, coupleTex]) {
      t.colorSpace = THREE.SRGBColorSpace
      t.generateMipmaps = true
      t.minFilter = THREE.LinearMipmapLinearFilter
      t.magFilter = THREE.LinearFilter
      t.anisotropy = 16
      t.needsUpdate = true
    }
  }, [pageLeftTex, pageRightTex, pageTurnTex, coupleTex])

  const backTexture = useMemo(() => {
    return createBackPageTexture(coupleTex.image)
  }, [coupleTex])

  const flipped = page >= 2
  const handleToggle = () => {
    if (setPage) setPage((p) => (p >= 2 ? 1 : 2))
  }

  return (
    <group position={[0, 0, 0]}>
      <StaticPage side={-1} texture={pageLeftTex} visible={!flipped} />
      <StaticPage side={1} texture={pageRightTex} />
      <TurningPage
        frontTexture={pageTurnTex}
        backTexture={backTexture || coupleTex}
        flipped={flipped}
        onToggle={handleToggle}
      />
    </group>
  )
}
