import * as THREE from 'three'

export const PAGE_W = 2.24
export const PAGE_H = 2.98
export const PAPER = '#ede0c8'
export const SEG_X = 42
export const SEG_Z = 16

export const PAGE_SEGMENTS = 30
export const SEGMENT_WIDTH = PAGE_W / PAGE_SEGMENTS
export const insideCurveStrength = 0.20
export const outsideCurveStrength = 0.06
export const turningCurveStrength = 0.09
export const easingFactor = 0.5
export const easingFactorFold = 0.3
export const degToRad = THREE.MathUtils.degToRad

export const skinnedPageGeometry = new THREE.BoxGeometry(
  PAGE_W, PAGE_H, 0.003,
  PAGE_SEGMENTS, 2
)
skinnedPageGeometry.translate(PAGE_W / 2, 0, 0)

const spPosition = skinnedPageGeometry.attributes.position
const skinIndices = []
const skinWeights = []
const vertex = new THREE.Vector3()
for (let i = 0; i < spPosition.count; i++) {
  vertex.fromBufferAttribute(spPosition, i)
  const x = vertex.x
  const boneIndex = Math.max(0, Math.floor(x / SEGMENT_WIDTH))
  let boneWeight = (x % SEGMENT_WIDTH) / SEGMENT_WIDTH
  skinIndices.push(boneIndex, Math.min(boneIndex + 1, PAGE_SEGMENTS), 0, 0)
  skinWeights.push(1 - boneWeight, boneWeight, 0, 0)
}
skinnedPageGeometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4))
skinnedPageGeometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4))

export const pageEdgeCream = new THREE.MeshStandardMaterial({ color: '#dfc79f', roughness: 0.96 })
export const pageEdgeSpine = new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.8 })
export const pageEdgeMaterials = [
  pageEdgeCream, // 0: +X
  pageEdgeSpine, // 1: -X (spine)
  pageEdgeCream, // 2: +Y
  pageEdgeCream, // 3: -Y
]

export const pagesData = [
  { front: 'page-left', back: 'page-turn' },
  { front: 'page-right', back: 'page-left' },
  { front: 'page-turn', back: 'page-right' },
]
