import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {setTimeout as pause} from 'node:timers/promises'
import {chromium} from 'playwright'

// Captures two poses with the identical camera/lights/materials and verifies
// THREE.BaseBookRig actual rotation in radians, not an assumed URL flag.
const dir='dist/book-pose-review'
await fs.mkdir(dir,{recursive:true})
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{stdio:'ignore'})
let browser
const report={}
try{
 let ready=false
 for(let i=0;i<100;i++){
   try{const r=await fetch('http://127.0.0.1:4173/');if(r.ok){ready=true;break}}catch{}
   await pause(300)
 }
 if(!ready)throw new Error('Preview server unavailable')
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
 for(const [label,query,expect] of [
   ['legacy','&bookPose=legacy',[34,-4.5,-2.2]],
   ['straight','',[34,0,0]],
 ]){
  const page=await browser.newPage({viewport:{width:1100,height:790},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  const url='http://127.0.0.1:4173/?look=hero&lightPass=p1&cameraPass=front&qa=1&codec=meshopt&props=off&fps=24&dpr=1'+query
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
  await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady && window.__TEST_STAGE__?.getIntroState?.()==='completed' && window.__DEBUG_BASE_RIG__,null,{timeout:180000,polling:500})
  await page.waitForTimeout(1400)
  const state=await page.evaluate(()=>{
    const p=window.__DEBUG_BASE_RIG__
    return {deg:p.rotation.toArray().slice(0,3).map(x=>Math.round(x*180/Math.PI*1000)/1000),
      position:p.position.toArray(),fov:window.__LUMISLE_HERO_FRAMING__,
      intro:window.__TEST_STAGE__.getIntroState()}
  })
  for(let i=0;i<3;i++)if(Math.abs(state.deg[i]-expect[i])>.02)
    throw Error(label+' did not update actual book rig: '+JSON.stringify(state)+' expected '+JSON.stringify(expect))
  if(errors.length)throw Error(label+' browser errors: '+errors.join(';'))
  const bytes=await page.screenshot({path:dir+'/'+label+'.jpg',type:'jpeg',quality:85,timeout:60000})
  report[label]={...state,errors,imageBytes:bytes.length}
  await page.close()
  console.log('P5_BOOK_WORLD_ROTATION',label,JSON.stringify(report[label]))
 }
 const a=report.legacy,b=report.straight
 if(JSON.stringify(a.position)!==JSON.stringify(b.position))
  throw Error('Book translation changed between A/B')
 if(a.fov.zoom!==b.fov.zoom || JSON.stringify(a.fov.position)!==JSON.stringify(b.fov.position))
  throw Error('Camera changed between book pose variants')
 await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2))
 console.log('P5_BOOK_VISUAL_QA_PASS',JSON.stringify({legacy:a.deg,straight:b.deg,camera:b.fov}))
}catch(err){
 console.error('P5_BOOK_VISUAL_QA_FAIL',err)
 await fs.writeFile(dir+'/failure.txt',String(err))
 process.exitCode=1
}finally{
 if(browser)await browser.close()
 server.kill('SIGTERM')
}
