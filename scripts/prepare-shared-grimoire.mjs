/**
 * P0-2: De-duplicate byte-identical grimoire WebP maps across 3 Meshopt GLBs.
 *
 * Three GLBs each embed the very same 3 WebP maps. Rather than re-encode,
 * resample, re-light or simplify anything, publish three .gltf/.bin pairs
 * and one set of shared, byte-identical WebP files.
 *
 * The fallback Meshopt buffer stays virtual (EXT_meshopt_compression), and
 * the compressed geometry payload is byte-for-byte unchanged.
 *
 * A/B only: ?codec=shared. The default ?codec=meshopt is untouched.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const root = 'public/models/variants'
const shared = path.join(root,'shared')
fs.mkdirSync(shared,{recursive:true})
const names = ['grimoire_clean_front','grimoire_clean_back','grimoire_clean_spine']
const assert = (ok,msg) => { if(!ok) throw new Error('[grimoire-shared] '+msg) }
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex')
const sharedMaps = new Map()
const records = []

for(const name of names) {
  const source = fs.readFileSync(path.join(root,name+'.meshopt.glb'))
  assert(source.readUInt32LE(0)===0x46546c67,'not GLB: '+name)
  assert(source.readUInt32LE(4)===2,'not glTF v2: '+name)
  const jsonLen = source.readUInt32LE(12)
  const json = JSON.parse(source.subarray(20,20+jsonLen).toString('utf8'))
  const binHeader = 20+jsonLen
  const binLen = source.readUInt32LE(binHeader)
  assert(source.readUInt32LE(binHeader+4)===0x004e4942,'missing BIN chunk: '+name)
  const bin = source.subarray(binHeader+8,binHeader+8+binLen)
  assert(bin.length===json.buffers[0].byteLength,'unexpected BIN size: '+name)
  assert(json.buffers.length===2 &&
    json.buffers[1].extensions?.EXT_meshopt_compression?.fallback,
    'expected virtual Meshopt fallback: '+name)
  assert((json.images||[]).length===3,'expected three shared maps: '+name)
  const imageViews=new Set(json.images.map(img=>img.bufferView))
  assert(imageViews.size===3,'images must reference distinct views: '+name)
  const originalBufferViewCount=json.bufferViews.length
  const extViews=json.bufferViews.filter((v,i)=>
    !imageViews.has(i)&&v.extensions?.EXT_meshopt_compression)
  assert(extViews.length>0 &&
    extViews.length===json.bufferViews.length-imageViews.size,
    'unknown non-image buffer views: '+name)
  // The image payload is the head of the physical BIN; the trailing payload
  // is compressed Meshopt data. Discard only the unreferenced embedded maps.
  const geometryStart=Math.min(...extViews.map(v=>v.extensions.EXT_meshopt_compression.byteOffset))
  assert(geometryStart>0 && geometryStart%4===0,'misaligned payload: '+name)
  for(const i of imageViews) {
    const v=json.bufferViews[i]
    assert(v.buffer===0 && (v.byteOffset||0)+v.byteLength<=geometryStart,
      'embedded WebP overlaps geometry: '+name)
  }
  assert(extViews.every(v=>v.extensions.EXT_meshopt_compression.buffer===0),
    'non-zero compressed data buffer: '+name)

  const mapping=new Map()
  json.bufferViews=json.bufferViews.filter((v,i)=>{
    if(imageViews.has(i))return false
    mapping.set(i,mapping.size)
    const e=v.extensions.EXT_meshopt_compression
    e.byteOffset-=geometryStart
    assert(e.byteOffset>=0 && e.byteOffset+e.byteLength<=bin.length-geometryStart,
      'compressed view outside physical BIN: '+name)
    return true
  })
  for(const acc of json.accessors||[]) {
    if(acc.bufferView!==undefined) {
      assert(mapping.has(acc.bufferView),'accessor referenced image view: '+name)
      acc.bufferView=mapping.get(acc.bufferView)
    }
  }
  // Original image indices must be read from the pristine header; avoid
  // remapping their bufferViews before extracting the bytes.
  const original=JSON.parse(source.subarray(20,20+jsonLen).toString('utf8'))
  const seen=[]
  for(let i=0;i<original.images.length;i++){
    const img=original.images[i]
    assert(img.mimeType==='image/webp','expected existing WebP bytes: '+name)
    const v=original.bufferViews[img.bufferView]
    const bytes=bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength)
    const digest=sha(bytes)
    const filename=digest.slice(0,20)+'.webp'
    const output=path.join(shared,filename)
    if(fs.existsSync(output)) assert(sha(fs.readFileSync(output))===digest,'shared asset collision: '+filename)
    else fs.writeFileSync(output,bytes)
    const key=img.name||'texture-'+i
    const prior=sharedMaps.get(key)
    if(prior)assert(prior.hash===digest,'maps differ across book pieces: '+key)
    else sharedMaps.set(key,{hash:digest,bytes:bytes.length,filename})
    json.images[i]={...json.images[i],uri:'shared/'+filename}
    delete json.images[i].bufferView
    seen.push({name:key,sha256:digest,bytes:bytes.length,uri:'shared/'+filename})
  }
  const binary=bin.subarray(geometryStart)
  json.buffers[0]={...json.buffers[0],byteLength:binary.length,uri:name+'.shared.bin'}
  const outJSON=path.join(root,name+'.shared.gltf')
  const outBIN=path.join(root,name+'.shared.bin')
  fs.writeFileSync(outJSON,JSON.stringify(json))
  fs.writeFileSync(outBIN,binary)
  assert(binary.equals(bin.subarray(geometryStart)),'geometry was modified: '+name)
  assert(json.bufferViews.length+seen.length===originalBufferViewCount,
    'bufferViews dropped unexpectedly: '+name)
  assert(json.accessors.length===original.accessors.length,'accessors changed: '+name)
  assert(json.meshes.length===original.meshes.length,'meshes changed: '+name)
  assert(json.materials.length===original.materials.length,'materials changed: '+name)
  records.push({name,originalBytes:source.length,geometryBytes:binary.length,
    jsonBytes:fs.statSync(outJSON).size,images:seen})
}
const sharedImageBytes=[...sharedMaps.values()].reduce((n,x)=>n+x.bytes,0)
const totalOriginal=records.reduce((n,x)=>n+x.originalBytes,0)
const totalPhysical=records.reduce((n,x)=>n+x.geometryBytes+x.jsonBytes,0)+sharedImageBytes
const saved=totalOriginal-totalPhysical
assert(sharedMaps.size===3,'not exactly three shared images')
assert(saved>4000000,'expected at least 4MB of unique WebP savings, got '+saved)
const report={
  source:'byte-identical WebP / unchanged Meshopt bytes / A-B opt-in only',
  units:'bytes',
  originalBytes:totalOriginal,
  splitBytes:totalPhysical,
  savedBytes:saved,
  savedPercent:+(saved/totalOriginal*100).toFixed(2),
  images:[...sharedMaps.entries()].map(([name,m])=>({name,...m})),
  records:records.map(({images,...r})=>r),
}
fs.writeFileSync('public/shared-grimoire-report.json',JSON.stringify(report,null,2))
console.log('[grimoire-shared] VERIFIED '+JSON.stringify(report))
