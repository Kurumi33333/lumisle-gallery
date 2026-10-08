import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

/** Exact-byte selective glTF extraction; never decimates or recompresses geometry. */
export function extractSelectedProps(root, source, destination, names) {
  const file=path.join(root,source),folder=path.dirname(file)
  const doc=JSON.parse(fs.readFileSync(file,'utf8'))
  if(doc.buffers?.length!==1||doc.skins?.length||doc.animations?.length)
    throw Error('Unsupported complex scene: '+source)
  const binary=fs.readFileSync(path.join(folder,doc.buffers[0].uri))
  const out=structuredClone(doc)
  const tables=['nodes','meshes','accessors','bufferViews','materials','textures','images','samplers']
  const seen=Object.fromEntries(tables.map(k=>[k,new Map()]))
  for(const k of tables)out[k]=[]
  let length=0;const chunks=[]
  const copy=(kind,id,transform)=>
  {
    if(id===undefined||id===null)return undefined
    if(seen[kind].has(id))return seen[kind].get(id)
    if(!doc[kind]?.[id])throw Error('Invalid '+kind+' #'+id+' in '+source)
    const n=out[kind].length
    seen[kind].set(id,n)
    out[kind].push(null)
    out[kind][n]=transform?transform(structuredClone(doc[kind][id])):structuredClone(doc[kind][id])
    return n
  }
  const view=id=>copy('bufferViews',id,obj=>{
    if(obj.buffer!==0)throw Error('Expected one buffer')
    const pad=(4-length%4)%4
    if(pad){chunks.push(Buffer.alloc(pad));length+=pad}
    const bytes=binary.subarray(obj.byteOffset||0,(obj.byteOffset||0)+obj.byteLength)
    if(bytes.length!==obj.byteLength)throw Error('Invalid bufferView size')
    chunks.push(Buffer.from(bytes))
    obj.byteOffset=length;obj.buffer=0;length+=bytes.length
    return obj
  })
  const accessor=id=>copy('accessors',id,obj=>{
    if(obj.bufferView!==undefined)obj.bufferView=view(obj.bufferView)
    if(obj.sparse){
      obj.sparse.indices.bufferView=view(obj.sparse.indices.bufferView)
      obj.sparse.values.bufferView=view(obj.sparse.values.bufferView)
    }
    return obj
  })
  const image=id=>copy('images',id,obj=>{
    if(obj.bufferView!==undefined)obj.bufferView=view(obj.bufferView)
    if(obj.uri?.endsWith('_2k.jpg') && /^(camera|candleholder|books)\//.test(source)){
      const uri=obj.uri.replace('_2k.jpg','_1k.jpg')
      if(!fs.existsSync(path.join(folder,uri)))throw Error('Missing authored 1K image: '+uri)
      obj.uri=uri
    }
    return obj
  })
  const texture=id=>copy('textures',id,obj=>{
    if(obj.source!==undefined)obj.source=image(obj.source)
    if(obj.sampler!==undefined)obj.sampler=copy('samplers',obj.sampler)
    for(const ext of Object.values(obj.extensions||{})){
      if(typeof ext.source==='number')ext.source=image(ext.source)
    }
    return obj
  })
  const replaceTextures=(node,key='')=>{
    if(Array.isArray(node))return node.map(x=>replaceTextures(x))
    if(node&&typeof node==='object'){
      if(key.endsWith('Texture')&&typeof node.index==='number')node.index=texture(node.index)
      for(const [k,v]of Object.entries(node))if(k!=='index')node[k]=replaceTextures(v,k)
    }
    return node
  }
  const material=id=>copy('materials',id,obj=>replaceTextures(obj))
  const mesh=id=>copy('meshes',id,obj=>{
    for(const p of obj.primitives){
      if(p.indices!==undefined)p.indices=accessor(p.indices)
      if(p.material!==undefined)p.material=material(p.material)
      for(const [key,id]of Object.entries(p.attributes||{}))p.attributes[key]=accessor(id)
      for(const target of p.targets||[])for(const [key,id]of Object.entries(target))target[key]=accessor(id)
    }
    return obj
  })
  const selected=names.map(name=>{
    const src=doc.nodes.find(n=>n.name===name)
    if(!src)throw Error('Missing selected node: '+name)
    if(src.children?.length||src.skin!==undefined)throw Error('Unsupported node child/skin: '+name)
    const node=structuredClone(src)
    if(node.mesh!==undefined)node.mesh=mesh(node.mesh)
    return node
  })
  out.nodes=selected
  out.scenes=[{nodes:selected.map((_,i)=>i)}]
  out.scene=0
  const binName=path.basename(destination,'.gltf')+'.bin'
  out.buffers=[{uri:binName,byteLength:length}]
  out.asset.extras={...(out.asset.extras||{}),selectedNodes:names}
  const dest=path.join(root,destination)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  const packed=Buffer.concat(chunks,length)
  // Binary segments must be identical to their original bytes, modulo 4-byte alignment.
  for(const [oldIndex,newIndex]of seen.bufferViews){
    const a=doc.bufferViews[oldIndex],b=out.bufferViews[newIndex]
    const before=binary.subarray(a.byteOffset||0,(a.byteOffset||0)+a.byteLength)
    const after=packed.subarray(b.byteOffset,b.byteOffset+b.byteLength)
    if(!before.equals(after))throw Error('Binary geometry changed in: '+source)
  }
  for(let i=0;i<names.length;i++){
    const a=doc.nodes.find(n=>n.name===names[i])
    const m=doc.meshes[a.mesh],n=out.meshes[selected[i].mesh]
    if(m.primitives.length!==n.primitives.length)throw Error('Primitive count changed')
    for(let j=0;j<m.primitives.length;j++){
      const p=m.primitives[j],q=n.primitives[j]
      if(doc.accessors[p.attributes.POSITION].count!==out.accessors[q.attributes.POSITION].count ||
      (p.indices!==undefined&&doc.accessors[p.indices].count!==out.accessors[q.indices].count))
        throw Error('Vertex / index counts changed')
    }
  }
  fs.writeFileSync(path.join(path.dirname(dest),binName),packed)
  fs.writeFileSync(dest,JSON.stringify(out))
  const info={source,destination,geometryBytesBefore:binary.length,
    geometryBytesAfter:length,meshCount:out.meshes.length,
    materialCount:out.materials.length,imageCount:out.images.length}
  console.log('[props-pruned] '+JSON.stringify(info))
  return info
}
