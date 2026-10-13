import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'

const out='dist/p21-cut-thickness'
await fs.mkdir(out,{recursive:true})
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{stdio:'ignore'})
let browser
const variants=[
 ['baseline-13.4mm',.0134,1.216],
 ['cut-14.5mm',.0145,1.216],
 ['cut-15.2mm',.0152,1.216],
 ['cut-15.6mm',.0156,1.216],
 ['cut-16.0mm',.0160,1.216],
 ['cut-16.2mm',.0162,1.216],
 ['cut-16.4mm',.0164,1.216],
 ['cut-16.0mm-nearflush-1218',.0160,1.218],
]
const report={cases:{},errors:[],opening:null,geometry:null}
try{
 let ready=false
 for(let i=0;i<100;i++){
  try{if((await fetch('http://127.0.0.1:4173')).ok){ready=true;break}}catch{}
  await sleep(260)
 }
 if(!ready)throw Error('Vite preview never started')
 browser=await chromium.launch({headless:true,args:[
  '--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle',
  '--use-angle=swiftshader','--disable-dev-shm-usage'
 ]})
 const page=await browser.newPage({viewport:{width:1100,height:790},deviceScaleFactor:1})
 page.on('pageerror',e=>report.errors.push(String(e)))
 const url='http://127.0.0.1:4173/?look=hero&lightPass=p1&cameraPass=front&visualPass=heirloom&codec=meshopt&qa=1&props=off&fps=24&dpr=1&casePass=exterior&finishPass=atelier&edgePass=flush'
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:65000})
 await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady &&
  window.__TEST_STAGE__?.getIntroState?.()==='completed',null,{timeout:180000,polling:600})
 await page.evaluate(()=>{
  const stage=window.__TEST_STAGE__
  stage.playIntro()
  window.__DEBUG_INTRO_TL__.pause(0)
  Object.assign(stage.intro.poseRef.current,{posX:12.3,posY:94,posZ:82,rotX:34,rotY:0,rotZ:0,scale:.59})
  stage.intro.coverOpenRef.current.val=0
  stage.intro.flipCascadeRef.current.val=0
  stage.intro.displayedCascadeRef.current.val=0
 })
 await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===0 &&
  window.__TEST_STAGE__?.getIntroState?.()==='playing',null,{timeout:110000,polling:450})
 await page.waitForTimeout(750)
 report.geometry=await page.evaluate(()=>{
  const m=window.__SCENE__?.getObjectByName('P12PhysicalGildedPageCut')
  if(!m?.isMesh)throw Error('No real closed gilded page cut')
  return {scale:m.scale.toArray(),visible:m.visible,pose:window.__CLOSED_SHELL_ALIGNMENT__}
 })
 if(!report.geometry.visible||Math.abs(report.geometry.scale[2]-1.216)>0.000001)
  throw Error('P20 route does not mount its physical flush cut')

 const clip={x:425,y:458,width:465,height:210}
 const cdp=await page.context().newCDPSession(page)
 const capture=async(file,clipRect,quality=88)=>{
  try{return await page.screenshot({path:file,type:'jpeg',quality,clip:clipRect,timeout:90000,animations:'disabled'})}
  catch(err){
   console.warn('P21_PLAYWRIGHT_CAPTURE_RETRY_CDP',file,String(err).slice(0,160))
   const opts={format:'jpeg',quality,fromSurface:true,captureBeyondViewport:false}
   if(clipRect)opts.clip={...clipRect,scale:1}
   const shot=await cdp.send('Page.captureScreenshot',opts,{timeout:90000})
   const bytes=Buffer.from(shot.data,'base64')
   await fs.writeFile(file,bytes)
   return bytes
  }
 }
 const compare=async(baseline,candidate)=>page.evaluate(async({baseline,candidate})=>{
  const toPixels=async text=>{
   const image=new Image()
   image.src='data:image/jpeg;base64,'+text
   await image.decode()
   const c=document.createElement('canvas')
   c.width=image.naturalWidth;c.height=image.naturalHeight
   const ctx=c.getContext('2d',{willReadFrequently:true})
   ctx.drawImage(image,0,0)
   return {bytes:ctx.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height}
  }
  const old=await toPixels(baseline),fresh=await toPixels(candidate)
  const regions={rimBand:[65,410,118,148],celestialRelief:[160,305,0,103],whole:[0,old.w,0,old.h]}
  return Object.fromEntries(Object.entries(regions).map(([name,[x0,x1,y0,y1]])=>{
   let n=0,changed=0,darkOld=0,darkNew=0,sum=0
   for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=(y*old.w+x)*4
    const a=.2126*old.bytes[i]+.7152*old.bytes[i+1]+.0722*old.bytes[i+2]
    const b=.2126*fresh.bytes[i]+.7152*fresh.bytes[i+1]+.0722*fresh.bytes[i+2]
    darkOld+=a<48?1:0;darkNew+=b<48?1:0
    changed+=Math.abs(b-a)>15?1:0
    sum+=Math.abs(b-a);n++
   }
   return [name,{darkBefore:+(darkOld/n).toFixed(4),darkAfter:+(darkNew/n).toFixed(4),
    changed:+(changed/n).toFixed(4),delta:+(sum/n).toFixed(2)}]
  }))
 },{baseline,candidate})
 let base=null
 for(const [id,scaleY,scaleZ] of variants){
  await page.evaluate(({scaleY,scaleZ})=>{
   const m=window.__SCENE__.getObjectByName('P12PhysicalGildedPageCut')
   m.scale.y=scaleY
   m.scale.z=scaleZ
  },{scaleY,scaleZ})
  await page.waitForTimeout(320)
  console.log('P21_CAPTURE_BEGIN',id)
  const img=await capture(out+'/'+id+'.jpg',clip)
  if(img.length<3500)throw Error('Empty WebGL capture '+id)
  if(!base)base=img.toString('base64')
  if(id==='baseline-13.4mm'||id==='cut-16.0mm'||id==='cut-16.0mm-nearflush-1218')
   await capture(out+'/full-'+id+'.jpg',undefined,85)
  report.cases[id]={scaleY,scaleZ,physicalHeightMm:scaleY*1000,physicalLength:0.286*scaleZ,
   halfOverhang:(.348-.286*scaleZ)/2,pixels:await compare(base,img.toString('base64'))}
  console.log('P21_NEAR_FLUSH_CASE',id,JSON.stringify(report.cases[id].pixels.rimBand))
 }
 // Keep P20 flush scale for opening: this cut is a CLOSED-only physical body.
 await page.evaluate(()=>{
  const scene=window.__SCENE__
  scene.getObjectByName('P12PhysicalGildedPageCut').scale.y=.0134
  scene.getObjectByName('P12PhysicalGildedPageCut').scale.z=1.216
  const stage=window.__TEST_STAGE__
  stage.intro.coverOpenRef.current.val=1
  stage.intro.flipCascadeRef.current.val=3
  stage.intro.displayedCascadeRef.current.val=3
 })
 await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===1,null,{timeout:60000,polling:450})
 await page.waitForTimeout(700)
 report.opening=await page.evaluate(()=>{
  const cut=window.__SCENE__.getObjectByName('P12PhysicalGildedPageCut')
  return {cutHidden:!cut.visible,coverEase:window.__CLOSED_SHELL_ALIGNMENT__.coverEase,
   activePhotoRig:!!window.__SCENE__.getObjectByName('RightPageBlock'),
   spine:!!window.__SCENE__.getObjectByName('OpenGutter')}
 })
 await capture(out+'/full-p20-open.jpg',undefined,85)
 if(!report.opening.cutHidden||!report.opening.activePhotoRig||!report.opening.spine)
  throw Error('P20 opening state regression '+JSON.stringify(report.opening))
 if(report.errors.length)throw Error('WebGL errors '+report.errors.join('; '))
 report.ranking=Object.entries(report.cases).filter(([name])=>name!=='baseline-13.4mm')
  .map(([name,v])=>({name,...v.pixels.rimBand,overhangMm:+(v.halfOverhang*1000).toFixed(3)}))
  .sort((a,b)=>a.darkAfter-b.darkAfter)
 await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2))
 const cards=variants.map(([id])=>'<figure><img src="'+id+'.jpg" alt="'+id+'"><figcaption>'+id+'</figcaption></figure>').join('')
 await fs.writeFile(out+'/index.html','<!doctype html><html lang="zh"><meta charset="utf-8"><title>P21 closed page block thickness audit</title>'+
  '<style>body{margin:0;background:#191511;color:#efe3d0;font:14px system-ui;padding:20px}main{max-width:1500px;margin:auto}section{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}img{width:100%;border-radius:8px}figure{margin:0}figcaption{padding:10px}a{color:#d9bb79}@media(max-width:850px){section{grid-template-columns:1fr}}</style>'+
  '<main><h1>P21 | 封面夹层实体书页厚度测试</h1><p>同机位真实 WebGL。冻结真实 3D 书本姿态与中央浮雕，仅改变闭合时实体书口厚度，从 13.4 到 16.4mm，观察原本的暗空隙是否变亮。页边距和星盘变化见 <a href="report.json">测试报告</a>。</p><section>'+cards+'</section></main>')
 console.log('P21_REAL_WEBGL_THICKNESS_COMPLETE',variants.length)
}catch(e){
 console.error('P21_NEAR_FLUSH_FAILURE',e)
 await fs.writeFile(out+'/failure.txt',String(e))
 process.exitCode=1
}finally{
 if(browser)await browser.close()
 server.kill('SIGTERM')
}
