/**
 * P3 metal component surgery, experimental and meshopt-decoder specific.
 *
 * Live THREE.Raycaster identified nine disconnected SPINE ornament islands
 * below the closed lower left gold corner (faces and seeds recorded from the
 * same 960x740 frozen camera). All selection is done against the actual
 * decoded indexed geometry, never assumed to match original raw GLB order.
 *
 * Unlike "vertex smoothing" this does not stretch intact gold filigree.
 * Remove ONLY disconnected, overhanging leaflets by degenerating their
 * triangle indices; leave brass sheet, leather, UV, vertex positions, actual
 * gold ferrule above them and all front/back cover meshes unchanged.
 */
export const SPINE_CORNER_FACE_SEEDS=Object.freeze([
  63844, 40063, 9658, 41479, 13918, 11041, 12490, 64321, 43181, 13361,
])
export const EXPECTED_SPINE_FACES=237436
export const EXPECTED_SPINE_VERTS=153457

export function cutIsolatedSpineCornerGeometry(geometry,{
  seeds=SPINE_CORNER_FACE_SEEDS,
  maxIslandFaces=1800,
  maxAffectedFaces=3500,
}={}){
  const index=geometry?.index
  const vertex=geometry?.getAttribute?.('position')
  if(!index||!vertex)throw Error('P3 spine cannot operate on non-indexed mesh')
  if(index.count/3!==EXPECTED_SPINE_FACES||vertex.count!==EXPECTED_SPINE_VERTS)
    throw Error('P3 meshopt spine topology changed; refuse stale face IDs')
  const original=index.array
  const n=vertex.count
  const parent=new Int32Array(n)
  for(let i=0;i<n;i++)parent[i]=i
  const root=initial=>{
    let v=initial
    while(parent[v]!==v){parent[v]=parent[parent[v]];v=parent[v]}
    return v
  }
  const unite=(a,b)=>{
    a=root(a);b=root(b)
    if(a!==b)parent[b]=a
  }
  for(let t=0;t<original.length;t+=3){
    unite(original[t],original[t+1])
    unite(original[t+1],original[t+2])
  }
  const faceCounts=new Uint32Array(n)
  for(let t=0;t<original.length;t+=3)faceCounts[root(original[t])]++
  const islands=new Map()
  for(const face of seeds){
    if(face<0||face>=original.length/3)throw Error('P3 invalid face ID '+face)
    const id=root(original[face*3])
    if(faceCounts[id]>maxIslandFaces)
      throw Error('P3 would cut structural spine: '+faceCounts[id]+' faces')
    islands.set(id,{component:id,faces:faceCounts[id],sampleFace:face})
  }
  const intended=[...islands.values()].reduce((sum,v)=>sum+v.faces,0)
  if(intended<=0||intended>maxAffectedFaces)
    throw Error('P3 unexpected spine trim scope: '+intended)
  const clone=geometry.clone()
  const indices=clone.index.array
  let changed=0
  for(let i=0;i<indices.length;i+=3){
    if(!islands.has(root(original[i])))continue
    indices[i+1]=indices[i]
    indices[i+2]=indices[i]
    changed++
  }
  if(changed!==intended)throw Error('P3 connected component count mismatch')
  clone.index.needsUpdate=true
  clone.computeBoundingBox()
  clone.computeBoundingSphere()
  return {geometry:clone,cutFaces:changed,allFaces:original.length/3,
    components:[...islands.values()]}
}
export function cutIsolatedSpineCornerScene(scene){
  let report
  scene.traverse(o=>{
    if(!o.isMesh||!o.geometry?.index)return
    if(report)throw Error('P3 expected exactly one spine authored mesh')
    report=cutIsolatedSpineCornerGeometry(o.geometry)
    o.geometry=report.geometry
  })
  if(!report)throw Error('P3 spine mesh missing')
  return {cutFaces:report.cutFaces,allFaces:report.allFaces,
    components:report.components}
}
