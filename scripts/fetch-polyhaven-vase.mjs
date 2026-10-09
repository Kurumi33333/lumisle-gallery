/**
 * Acquires a single CC0 source asset from the official Poly Haven API.
 * Controlled build-time download: the browser never calls third-party APIs.
 * https://polyhaven.com/a/brass_vase_03
 * Original texture files remain byte-exact; no material painting or fabrication.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const ID='brass_vase_03'
const root=path.resolve('public/models/vase/brass_vase_03')
const manifestURL='https://api.polyhaven.com/files/'+ID
const userAgent='Lumisle-Gallery-Asset-Pipeline/1.0 (CC0 Poly Haven)'

async function get(url) {
  const abort=new AbortController()
  const timer=setTimeout(()=>abort.abort(),45000)
  try {
    const res=await fetch(url,{headers:{'User-Agent':userAgent},signal:abort.signal})
    if(!res.ok)throw Error('Asset fetch '+res.status+' '+url)
    return Buffer.from(await res.arrayBuffer())
  } finally{clearTimeout(timer)}
}

const manifest=JSON.parse((await get(manifestURL)).toString('utf8'))
const entry=manifest?.gltf?.['1k']?.gltf
if(!entry?.url||typeof entry.url!=='string')
  throw Error('Official Poly Haven manifest does not provide 1K glTF: '+Object.keys(manifest))
const expectedHashes={}
const register=(info)=>{
  if(info?.url&&info?.md5)expectedHashes[decodeURIComponent(new URL(info.url).pathname.split('/').pop())]=info.md5
}
register(entry)
if(entry.include){
 const includes=Array.isArray(entry.include)?entry.include:Object.values(entry.include)
 includes.forEach(register)
}
const file=await get(entry.url)
if(entry.md5&&crypto.createHash('md5').update(file).digest('hex')!==entry.md5)
  throw Error('Official Poly Haven glTF hash mismatch')
const gltf=JSON.parse(file.toString('utf8'))
const uriList=[
 ...(gltf.buffers||[]).map(x=>x.uri),
 ...(gltf.images||[]).map(x=>x.uri)
].filter(uri=>uri&&!uri.startsWith('data:'))
fs.mkdirSync(root,{recursive:true})
const mainFile=path.join(root,ID+'_1k.gltf')
fs.writeFileSync(mainFile,file)
let size=file.length
for(const uri of new Set(uriList)){
 if(/^https?:|^\/|^\.\.(\/|\\)/i.test(uri))
  throw Error('Unexpected external/unsafe glTF dependency '+uri)
 // Official Poly Haven API includes explicit URLs for texture dependencies:
 // texture assets are NOT necessarily located relative to the glTF file.
 const included = entry.include?.[uri] ||
   Object.entries(entry.include || {}).find(([key]) => path.basename(key) === path.basename(uri))?.[1]
 const url = included?.url || new URL(uri,entry.url).href
 if (!included?.url) console.warn('[polyhaven-vase] API did not declare dependency path',uri,'using relative URL')
 const bytes=await get(url)
 const expected=included?.md5 || expectedHashes[path.basename(uri)]
 if(expected&&crypto.createHash('md5').update(bytes).digest('hex')!==expected)
  throw Error('Official dependency checksum mismatch '+uri)
 const dest=path.join(root,uri)
 if(!dest.startsWith(root+path.sep))throw Error('Path traversal refused '+uri)
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 fs.writeFileSync(dest,bytes)
 size+=bytes.length
}
if(!gltf.meshes?.length||!gltf.materials?.length)
 throw Error('Source glTF lacks authored meshes or PBR material')
 // Stable name for extraction: select the first authored render mesh node.
 const node=gltf.nodes?.find(n=>n.mesh!==undefined)
 if(!node)throw Error('No mesh-bearing glTF node')
 node.name=ID
 fs.writeFileSync(mainFile,JSON.stringify(gltf))
console.log('[polyhaven-vase] VERIFIED '+JSON.stringify({id:ID,source:entry.url,bytes:size,dependencies:uriList.length,meshes:gltf.meshes.length,materials:gltf.materials.length,license:'CC0'}))
