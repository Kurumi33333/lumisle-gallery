import * as THREE from 'three'
import { PAGE_WIDTH, PAGE_LENGTH, restingPageLift } from '../../utils/boundPageMath.js'

/**
 * Top photo and its 1mm overlapping paper-cut walls live in one two-material
 * BufferGeometry. The visible crown never changes its UV mapping or shape.
 */
export function makeBoundPhotoCrown(side) {
  if (side !== 'left' && side !== 'right') throw new Error('Invalid page side')
  const segmentsX = 32
  const segmentsZ = 12
  const surface = new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_LENGTH, segmentsX, segmentsZ)
  surface.rotateX(-Math.PI / 2)
  const pos = surface.attributes.position
  const getU = (x) => side === 'right'
    ? (x + PAGE_WIDTH / 2) / PAGE_WIDTH
    : (PAGE_WIDTH / 2 - x) / PAGE_WIDTH
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, restingPageLift(getU(pos.getX(i))))
  }
  surface.computeVertexNormals()
  const expanded = surface.toNonIndexed()
  const positions = Array.from(expanded.attributes.position.array)
  const normals = Array.from(expanded.attributes.normal.array)
  const uvs = Array.from(expanded.attributes.uv.array)
  const photoVertices = positions.length / 3
  surface.dispose()
  expanded.dispose()

  const addCut = (xa, za, xb, zb, nx, nz, u0, u1) => {
    const a = [xa, restingPageLift(getU(xa)), za]
    const b = [xb, restingPageLift(getU(xb)), zb]
    const bottomA = [xa, -0.001, za]
    const bottomB = [xb, -0.001, zb]
    for (const [p, u, v] of [
      [a, u0, 1], [bottomA, u0, 0], [b, u1, 1],
      [bottomA, u0, 0], [bottomB, u1, 0], [b, u1, 1],
    ]) {
      positions.push(...p)
      normals.push(nx, 0, nz)
      uvs.push(u, v)
    }
  }
  for (let i = 0; i < segmentsX; i++) {
    const x0 = -PAGE_WIDTH / 2 + PAGE_WIDTH * i / segmentsX
    const x1 = -PAGE_WIDTH / 2 + PAGE_WIDTH * (i + 1) / segmentsX
    addCut(x0, PAGE_LENGTH / 2, x1, PAGE_LENGTH / 2, 0, 1, i / segmentsX, (i + 1) / segmentsX)
    addCut(x1, -PAGE_LENGTH / 2, x0, -PAGE_LENGTH / 2, 0, -1, i / segmentsX, (i + 1) / segmentsX)
  }
  for (let i = 0; i < segmentsZ; i++) {
    const z0 = -PAGE_LENGTH / 2 + PAGE_LENGTH * i / segmentsZ
    const z1 = -PAGE_LENGTH / 2 + PAGE_LENGTH * (i + 1) / segmentsZ
    addCut(PAGE_WIDTH / 2, z1, PAGE_WIDTH / 2, z0, 1, 0, i / segmentsZ, (i + 1) / segmentsZ)
    addCut(-PAGE_WIDTH / 2, z0, -PAGE_WIDTH / 2, z1, -1, 0, i / segmentsZ, (i + 1) / segmentsZ)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.addGroup(0, photoVertices, 0)
  geo.addGroup(photoVertices, positions.length / 3 - photoVertices, 1)
  geo.computeBoundingSphere()
  return geo
}

/**
 * An actual paper-stack cut, not four smooth vertical rectangles. Height is
 * normalized [-.5,.5] so the existing page-turn stack mass animation can
 * scale the one mesh in Y; the top photo remains an independent fixed crown.
 * Corrugation is sub-millimetre and deterministic (no random noise/alloc/frame).
 *
 * Material groups retain the original BoxGeometry convention:
 * +X,-X,+Y,-Y,+Z,-Z, preserving existing gilding materials and photo maps.
 */
export function makeLayeredPageBlock() {
  const verts = [], uv = [], groupSpans = []
  const emit = (p, u, v) => { verts.push(...p); uv.push(u, v) }
  const quad = (a, b, c, d, u0, u1, v0, v1) => {
    emit(a,u0,v0); emit(b,u1,v0); emit(c,u1,v1)
    emit(a,u0,v0); emit(c,u1,v1); emit(d,u0,v1)
  }
  const halfX=PAGE_WIDTH/2, halfZ=PAGE_LENGTH/2
  const layers=28, subdivisions=12
  for(let face=0;face<6;face++) {
    const start=verts.length/3
    if (face===2 || face===3) {
      // +Y top: du=+X,dv=-Z -> +Y. -Y: du=+X,dv=+Z -> -Y.
      const top=face===2
      const y=top ? .5 : -.5
      for(let i=0;i<subdivisions;i++){
        const u0=i/subdivisions,u1=(i+1)/subdivisions
        const x0=-halfX+PAGE_WIDTH*u0, x1=-halfX+PAGE_WIDTH*u1
        quad(
          [x0,y,top?halfZ:-halfZ],[x1,y,top?halfZ:-halfZ],
          [x1,y,top?-halfZ:halfZ],[x0,y,top?-halfZ:halfZ],
          u0,u1,0,1
        )
      }
    } else {
      const point=(u,v)=>{
        // Outward shell displacement resolves into microscopic layer steps.
        // Ends stay flush with the top photo's skirt and cover liner.
        const envelope=Math.pow(Math.sin(Math.PI*v),2)
        const relief=envelope*(0.00010*Math.sin(v*28*2.31+face*2.7+u*4.2)
          +0.000065*Math.cos(v*28*3.13+u*7.9+face))
        const y=v-.5
        if(face===0)return [halfX+relief,y,halfZ-PAGE_LENGTH*u]
        if(face===1)return [-halfX-relief,y,-halfZ+PAGE_LENGTH*u]
        if(face===4)return [-halfX+PAGE_WIDTH*u,y,halfZ+relief]
        return [halfX-PAGE_WIDTH*u,y,-halfZ-relief]
      }
      for(let j=0;j<layers;j++)for(let i=0;i<subdivisions;i++){
        const u0=i/subdivisions,u1=(i+1)/subdivisions
        const v0=j/layers,v1=(j+1)/layers
        quad(point(u0,v0),point(u1,v0),point(u1,v1),point(u0,v1),u0,u1,v0,v1)
      }
    }
    groupSpans.push([start,verts.length/3-start,face])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  for(const [start,count,mat] of groupSpans)g.addGroup(start,count,mat)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
