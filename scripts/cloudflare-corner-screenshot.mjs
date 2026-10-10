// QA-only Cloudflare Pages build-time, real Chromium + WebGL validation.
// Images are written to dist/qa and published by Cloudflare Pages.
// Never ship this builder to release branch.
import fs from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright'

const out='dist/qa'
await fs.mkdir(out,{recursive:true})
const report={}
const proc=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{
  stdio:['ignore','pipe','pipe'],env:process.env
})
let stderr=''
proc.stderr.on('data',d=>stderr+=String(d))
const url='http://127.0.0.1:4173'
let browser
try{
  let ready=false
  for(let i=0;i<35;i++){
    if(proc.exitCode!==null)throw new Error('Vite server exited: '+stderr)
    try{
      const r=await fetch(url)
      if(r.ok){ready=true;break}
    }catch{}
    await sleep(400)
  }
  if(!ready)throw new Error('Vite server not ready: '+stderr)
  browser=await chromium.launch({headless:true,args:[
    '--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader',
    '--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'
  ]})
  for(const [name,sculpt] of [['baseline',false],['sculpted',true]]){
    const page=await browser.newPage({viewport:{width:960,height:740},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    const q='/?codec=meshopt&qa=1&props=off&look=hero&fps=24&dpr=1'+(sculpt?'&cornerFit=mesh':'')
    await page.goto(url+q,{waitUntil:'domcontentloaded',timeout:75000})
    await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady &&
      window.__TEST_STAGE__?.getIntroState?.()==='completed',
      null,{timeout:180000,polling:750})
    await page.evaluate(()=>{
      const ctl=window.__TEST_STAGE__
      ctl.playIntro()
      window.__DEBUG_INTRO_TL__.pause(0)
      Object.assign(ctl.intro.poseRef.current,{
        posX:12.3,posY:94,posZ:82,rotX:34,rotY:-4.5,rotZ:-2.2,scale:.59
      })
      ctl.intro.coverOpenRef.current.val=0
      ctl.intro.flipCascadeRef.current.val=0
      ctl.intro.displayedCascadeRef.current.val=0
    })
    await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===0 &&
      window.__TEST_STAGE__?.getIntroState?.()==='playing',
      null,{timeout:100000,polling:750})
    await page.waitForTimeout(600)
    const result=await page.evaluate(()=>({
      sculpt:window.__P3_CORNER_SCULPT__||null,
      shell:window.__CLOSED_SHELL_ALIGNMENT__||null
    }))
    if(sculpt && !(result.sculpt?.modified>0)) console.warn('P3_CORNER_ZERO_REAL_VERTICES',JSON.stringify(result))
    if(errors.length)throw new Error('JS errors: '+errors.join('; '))
    const path=out+'/'+name+'.jpg'
    const buf=await page.screenshot({path,type:'jpeg',quality:87,timeout:100000})
    if(buf.length<20000)throw new Error('Too-small screenshot '+name)
    report[name]={...result,bytes:buf.length,errors,realGeometryModified:sculpt ? (result.sculpt?.modified||0)>0 : null}
    await page.close()
  }
  await fs.writeFile(out+'/result.json',JSON.stringify(report,null,2))
  console.log('P3_CORNER_VISUAL_QA_ARTIFACTS',JSON.stringify(report)); if(!report.sculpted?.realGeometryModified)console.warn('P3_REQUIRES_GEOMETRY_SELECTION_REPAIR')
}catch(e){
  console.error('P3_CORNER_VISUAL_QA_FAILURE',e)
  await fs.writeFile(out+'/failure.txt',String(e)+'\n'+stderr)
  process.exitCode=1
}finally{
  if(browser)await browser.close()
  proc.kill('SIGTERM')
}
