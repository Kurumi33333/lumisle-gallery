import * as THREE from 'three'
import { EXTERIOR_CASE } from './exteriorCaseGeometry.js'

/**
 * P10: restore artisan coherence without overlaying disconnected historical
 * side metal. Cut only the old fragmented LONG edges (opt-in), retaining the
 * central astrolabe, leather embossing and upper/lower medallions. Rebuild two
 * matched long-edge filigree vines with raised brass stems, chased rosettes,
 * branching tendrils and metal leaf buds, all as actual Three.js geometry.
 *
 * No new GLB downloads, no photo UV/skin/animation changes. Same scale
 * and exact same moving front/back cover wing origin as P8/P9.
 */
export const FILIGREE_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('casePass') === 'exterior' &&
  ['ornament','atelier'].includes(new URLSearchParams(window.location.search).get('finishPass'))

export const FILIGREE_PROFILE=Object.freeze({
  sideX:EXTERIOR_CASE.width/2-0.029,
  surfaceY:-0.0096,
  spineMinZ:-0.128,
  spineMaxZ:0.128,
  stemRadius:0.00078,
  twigRadius:0.00051,
})

function tube(points,r,segments=40) {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points,false,'centripetal'),
    segments,r,6,false
  )
}

export function makeSideGoldVine(side) {
  if(![-1,1].includes(side))throw Error('Filigree side must be mirrored')
  const p=FILIGREE_PROFILE
  const pts=[]
  for(let i=0;i<=40;i++){
    const t=i/40,z=p.spineMinZ+t*(p.spineMaxZ-p.spineMinZ)
    // Low-frequency, intentionally small physical undulation. No wavy
    // translation animation or shader displacement at runtime.
    const x=side*(p.sideX+0.00125*Math.sin(2*Math.PI*2*t))
    pts.push(new THREE.Vector3(x,p.surfaceY,z))
  }
  const g=tube(pts,p.stemRadius,128)
  g.name='P10ContinuousGildedSideVine'
  return g
}

export function makeFiligreeTwig(side,zCentre,orientation) {
  if(![-1,1].includes(side)||![-1,1].includes(orientation))
    throw Error('Invalid filigree twig orientation')
  const p=FILIGREE_PROFILE
  const nodes=[]
  for(let i=0;i<=10;i++){
    const t=i/10
    nodes.push(new THREE.Vector3(
      side*(p.sideX-0.010*t),
      p.surfaceY-0.0003*Math.sin(Math.PI*t),
      zCentre+orientation*0.012*Math.sin(t*Math.PI/2)
    ))
  }
  const geo=tube(nodes,p.twigRadius,32)
  geo.name='P10RaisedChasedBranch'
  return geo
}

export function makeFiligreeRosette(side,z){
  const p=FILIGREE_PROFILE
  const g=new THREE.TorusGeometry(.0027,.00066,8,24)
  g.rotateX(-Math.PI/2)
  g.translate(side*p.sideX,p.surfaceY-0.0001,z)
  g.name='P10SolidBrassRoseWindow'
  return g
}

export function makeFiligreeBud(side,z,orientation){
  const p=FILIGREE_PROFILE
  const g=new THREE.SphereGeometry(1,10,7)
  g.scale(.0017,.00068,.0032)
  g.translate(side*(p.sideX-0.010),p.surfaceY-0.0004,z+orientation*.012)
  g.name='P10CastMetalLeafBud'
  return g
}

export function makeMatchedSideFiligree(){
  const rails=[],twigs=[],rosettes=[],leaves=[]
  for(const side of [-1,1]){
    rails.push(makeSideGoldVine(side))
    for(const z of [-.098,-.049,0,.049,.098]){
      for(const orientation of [-1,1]){
        twigs.push(makeFiligreeTwig(side,z,orientation))
        leaves.push(makeFiligreeBud(side,z,orientation))
      }
    }
    for(const z of [-.116,0,.116]){
      rosettes.push(makeFiligreeRosette(side,z))
    }
  }
  return {rails,twigs,rosettes,leaves}
}
