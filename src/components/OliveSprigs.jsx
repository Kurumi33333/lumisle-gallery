import React, { useEffect, useMemo } from 'react'
import * as THREE from 'three'

// Studio-scale olive sprigs: tapered woody branches and narrow lanceolate leaves.
// Unlike the original source's geranium-like round pot leaves these silhouettes
// reproduce Olea europaea's opposing slender silver-green foliage. Geometry
// is deterministic, compact, and all leaves are one hardware-instanced draw.
const STEM_PATHS = [
  [[0,0,0],[-0.008,0.027,-0.001],[-0.017,0.070,-0.006],[-0.034,0.118,-0.013]],
  [[0,0,0],[0.008,0.024,0.003],[0.015,0.056,0.012],[0.025,0.096,0.024]],
  [[0,0,0],[-0.004,0.022,-0.002],[-0.003,0.053,-0.014],[-0.013,0.103,-0.025]],
  [[0,0,0],[-0.010,0.025,0.007],[-0.015,0.057,0.014],[-0.022,0.108,0.028]],
]

function leafGeometry() {
  // A curled lanceolate leaflet along +Y: narrow base, widest at the middle,
  // tapering to a fine point. 12 vertical sections, both faces render.
  const divisions = 12
  const vertices = [], indices = [], uv = []
  for (let i = 0; i <= divisions; i++) {
    const t = i / divisions
    const blade = Math.pow(Math.sin(Math.PI * t), 1.12)
    const width = 0.235 * blade
    // A subtle furrow and tip curl to catch real directional light.
    const crease = 0.038 * blade
    const bend = 0.075 * t * t
    vertices.push(-width, t, bend + crease, 0, t, bend - crease * 0.45, width, t, bend + crease)
    uv.push(0,t,0.5,t,1,t)
    if (i < divisions) for(let side=0; side<2; side++){
      const n=i*3+side
      indices.push(n,n+3,n+1, n+1,n+3,n+4)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function makeSprigs() {
  const root = new THREE.Group()
  root.name = 'BotanicalOliveSprigs'
  const wood = new THREE.MeshStandardMaterial({color:'#65503a',roughness:0.93})
  const leafMaterial = new THREE.MeshStandardMaterial({
    color:'#d4d9cc', side:THREE.DoubleSide, roughness:0.89,
    metalness:0, depthWrite:true,
  })
  const leaves=[]
  const paths=STEM_PATHS.map(points=>new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))))
  for(let stemId=0;stemId<paths.length;stemId++){
    const curve=paths[stemId]
    const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,21,0.00085,5,false),wood)
    mesh.name='OliveWoodyStem'
    mesh.castShadow=true
    root.add(mesh)
    for(let node=1;node<=11;node++){
      const t=node/12
      const point=curve.getPoint(t)
      // Alternate pairs along the stem, each with asymmetry for a living silhouette.
      for(const sign of [-1,1]){
        const alternation=(stemId*11+node*7+Math.max(0,sign))%5
        const length=(0.019+alternation*0.00135)*(1-(t*0.19))
        const rotation=new THREE.Euler(
          sign*(0.36+alternation*.085),
          stemId*.48+node*.73 + (sign===1?Math.PI:0),
          sign*(.52+alternation*.047)+(stemId-1)*.11,
          'XYZ'
        )
        const position=point.clone().add(new THREE.Vector3(sign*.0015,0,0))
        const shade=['#68785e','#798567','#8a9277','#a5ab91','#5f715e'][alternation]
        leaves.push({position,rotation,length,shade})
      }
    }
  }
  const geometry=leafGeometry()
  const imesh=new THREE.InstancedMesh(geometry,leafMaterial,leaves.length)
  imesh.name='NarrowOliveLeaves'
  imesh.castShadow=true
  imesh.receiveShadow=true
  const object=new THREE.Object3D()
  leaves.forEach(({position,rotation,length,shade},i)=>{
    object.position.copy(position)
    object.rotation.copy(rotation)
    object.scale.setScalar(length)
    object.updateMatrix()
    imesh.setMatrixAt(i,object.matrix)
    imesh.setColorAt(i,new THREE.Color(shade))
  })
  imesh.instanceMatrix.needsUpdate=true
  if(imesh.instanceColor)imesh.instanceColor.needsUpdate=true
  imesh.frustumCulled=false
  root.add(imesh)
  root.userData.clean=()=>{
    for(const item of root.children)if(item.isMesh && item!==imesh)item.geometry.dispose()
    geometry.dispose()
    leafMaterial.dispose()
    wood.dispose()
  }
  return root
}

export function OliveSprigs() {
  const model=useMemo(()=>makeSprigs(),[])
  useEffect(()=>()=>model.userData.clean(),[model])
  return <primitive object={model}/>
}
