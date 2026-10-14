/**
 * P0-2 alternative to the external shared-GLTF request fan-out:
 * package front/back/spine as ONE Meshopt GLB retaining THREE separate scenes.
 * No simplification or image resizing/transcoding: glTF Transform's merge
 * deduplicates WebP maps before the same Meshopt 16-bit quantization as the
 * individual default files.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'

const root='public/models'
const names=['grimoire_clean_front','grimoire_clean_back','grimoire_clean_spine']
const output=path.join(root,'variants','grimoire_combined.meshopt.glb')
const assert=(ok,msg)=>{if(!ok)throw new Error('[grimoire-combo] '+msg)}
const hash=buf=>crypto.createHash('sha256').update(buf).digest('hex')
function parse(file){
 const buf=fs.readFileSync(file)
 assert(buf.readUInt32LE(0)===0x46546c67&&buf.readUInt32LE(4)===2,'bad GLB '+file)
 const length=buf.readUInt32LE(12),json=JSON.parse(buf.subarray(20,20+length).toString('utf8'))
 const binStart=20+length+8
 const images=(json.images||[]).map(img=>{
   assert(img.bufferView!==undefined,'external image in GLB '+file)
   const v=json.bufferViews[img.bufferView]
   return hash(buf.subarray(binStart+(v.byteOffset||0),binStart+(v.byteOffset||0)+v.byteLength))
 }).sort()
 const counts=(json.meshes||[]).flatMap(m=>m.primitives||[]).map(p=>({
   vertex:json.accessors[p.attributes.POSITION].count,
   index:p.indices===undefined?null:json.accessors[p.indices].count
 }))
 return {fileSize:buf.length,scenes:json.scenes?.length||0,meshes:json.meshes?.length||0,
   materials:json.materials?.length||0,images,counts,extensions:json.extensionsRequired||[]}
}
const originals=names.map(n=>parse(path.join(root,n+'.glb')))
assert(originals.every(x=>x.scenes===1&&x.meshes===1&&x.images.length===3),
  'expected 3 separate originals with same 3 images')
const originalImages=originals[0].images
for(const x of originals.slice(1))assert(JSON.stringify(x.images)===JSON.stringify(originalImages),
  'image bytes differ; never deduplicate different material maps')

const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'lumisle-combo-'))
const intermediate=path.join(tmp,'combined-raw.glb')
const cli=(cmd,args)=>{
 const proc=spawnSync('npx',['-y','@gltf-transform/cli@4.2.0',cmd,...args],{
   stdio:'inherit',timeout:240000
 })
 assert(proc.status===0,cmd+' failed (exit '+proc.status+')')
}
try{
 cli('merge',[...names.map(n=>path.join(root,n+'.glb')),intermediate])
 const raw=parse(intermediate)
 assert(raw.scenes===3&&raw.meshes===3,
   'merge did not preserve three independent authored scenes')
 assert(JSON.stringify(raw.images)===JSON.stringify(originalImages),
   'merge altered embedded WebP content or failed to deduplicate textures')
 cli('meshopt',[intermediate,output,
   '--quantize-position','16','--quantize-normal','16',
   '--quantize-texcoord','16','--quantize-color','16'])
 const final=parse(output)
 assert(final.scenes===3&&final.meshes===3,'compressed combo lost scenes/meshes')
 assert(final.images.length===3&&JSON.stringify(final.images)===JSON.stringify(originalImages),
   'combined map content changed')
 const expectedCounts=originals.flatMap(x=>x.counts).sort((a,b)=>a.vertex-b.vertex)
 const actualCounts=final.counts.sort((a,b)=>a.vertex-b.vertex)
 assert(JSON.stringify(expectedCounts)===JSON.stringify(actualCounts),
   'vertex/index counts changed')
 assert(final.extensions.includes('EXT_meshopt_compression')&&
   final.extensions.includes('EXT_texture_webp'),'missing required glTF extensions')
 const standalone=names.reduce((n,x)=>n+fs.statSync(path.join(root,'variants',x+'.meshopt.glb')).size,0)
 assert(final.fileSize<standalone-4000000,
   'not enough savings: '+final.fileSize+' vs '+standalone)
 const report={
   input:'three unchanged original book GLBs',scenes:final.scenes,
   standaloneBytes:standalone,combinedBytes:final.fileSize,
   savedBytes:standalone-final.fileSize,
   savedPercent:+(100*(standalone-final.fileSize)/standalone).toFixed(2),
   imageSHA256:final.images,meshCounts:actualCounts,
   noImageReencoding:true,authoredScenesPreserved:true,
 }
 fs.writeFileSync('public/combined-grimoire-report.json',JSON.stringify(report,null,2))
 console.log('[grimoire-combo] VERIFIED '+JSON.stringify(report))
}finally{
 fs.rmSync(tmp,{recursive:true,force:true})
}
