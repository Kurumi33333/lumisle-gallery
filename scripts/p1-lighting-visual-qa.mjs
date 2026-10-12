// QA-only branch: reproduce an identical WebGL camera/pose and photograph
// baseline + P1 warm/cool lighting. Never merge this into the runtime build.
import fs from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

const out = 'dist/qa'
await fs.mkdir(out,{recursive:true})
const proc=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{
  stdio:['ignore','pipe','pipe'],env:process.env
})
let stderr=''
proc.stderr.on('data',chunk=>stderr+=String(chunk))
let browser
const report={}
try {
  let ready=false
  for(let i=0;i<60;i++){
    if(proc.exitCode!==null)throw Error('preview process failed '+stderr)
    try{const response=await fetch('http://127.0.0.1:4173/');if(response.ok){ready=true;break}}catch{}
    await delay(350)
  }
  if(!ready)throw Error('Local preview did not start '+stderr)
  browser=await chromium.launch({headless:true,args:[
    '--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader',
    '--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'
  ]})
  for(const [pass,suffix] of [['before',''],['p1','&lightPass=p1']]){
    const page=await browser.newPage({viewport:{width:1100,height:790},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    const url='http://127.0.0.1:4173/?look=hero&codec=meshopt&qa=1&fps=24&dpr=1&props=off'+suffix
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:75000})
    await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady&&
      window.__TEST_STAGE__?.getIntroState?.()==='completed',
      null,{timeout:180000,polling:700})
    await page.waitForTimeout(1600)
    const settled=await page.evaluate(()=>{
      const sun=window.__SCENE__?.getObjectByName('CinematicKeySun')
      const bounce=window.__SCENE__?.getObjectByName('P1WarmTableBounce')
      return {intro:window.__TEST_STAGE__?.getIntroState?.(),
        sunIntensity:sun?.intensity, sunColor:sun?.color?.getHexString(),
        bounceIntensity:bounce?.intensity??0, hasP1Bounce:!!bounce,
        pmrem:window.__LUMISLE_REFLECTION_STUDIO__||null,
        photo:window.__INTRO_FRAME_ATOMIC__||null}
    })
    if(settled.hasP1Bounce!==(pass==='p1'))
      throw Error('A/B lamp not isolated: '+JSON.stringify({pass,settled}))
    const openImage=await page.screenshot({path:out+'/'+pass+'-open.jpg',type:'jpeg',quality:88,timeout:100000})
    if(openImage.length<18000)throw Error('Open image missing for '+pass)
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
      null,{timeout:120000,polling:700})
    await page.waitForTimeout(1000)
    const closedImage=await page.screenshot({path:out+'/'+pass+'-closed.jpg',type:'jpeg',quality:88,timeout:100000})
    if(closedImage.length<18000)throw Error('Closed image missing for '+pass)
    if(errors.length)throw Error('Browser JS errors '+pass+': '+errors.join(' / '))
    report[pass]={url,openBytes:openImage.length,closedBytes:closedImage.length,
      settled,closed:await page.evaluate(()=>window.__CLOSED_SHELL_ALIGNMENT__),errors}
    await page.close()
    console.log('P1_WEBGL_CAPTURE',pass,JSON.stringify(report[pass]))
  }
  await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2))
  const html=`<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>P1 · Lighting comparison</title><style>
  :root{color-scheme:dark;font-family:ui-sans-serif,system-ui,sans-serif}*{box-sizing:border-box}
  body{background:#151513;color:#e8e2d5;margin:0;padding:40px min(6vw,80px)}
  header{max-width:900px;margin:0 auto 32px}h1{font:500 clamp(28px,4vw,44px) Georgia,serif;letter-spacing:-.035em}
  p{color:#a49d8e;line-height:1.7}section{max-width:1440px;margin:0 auto 50px}
  h2{font:500 22px Georgia,serif;margin:18px 0}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
  figure{margin:0}img{display:block;max-width:100%;width:100%;border-radius:12px}
  figcaption{font-size:13px;color:#b8b0a0;padding:12px 0}.links{margin-top:20px;font-size:14px}
  a{color:#e7cbaa}code{color:#b8c4d0}@media(max-width:760px){body{padding:24px 14px}.pair{grid-template-columns:1fr}}
  </style></head><body>
  <header><p>VISUAL QA · P1 LIGHTING</p><h1>Antique atelier — before / after</h1>
  <p>同一套模型、镜头、姿态与材质。只比较光照：左侧旧版，右侧 P1。无 Bloom 和额外阴影渲染。</p>
  <p class="links"><a href="/?look=hero&codec=meshopt">旧版交互</a> · <a href="/?look=hero&codec=meshopt&lightPass=p1">P1 交互</a> · <a href="./report.json">诊断数据</a></p></header>
  <section><h2>01 · Open book</h2><div class="pair">
  <figure><img src="before-open.jpg"><figcaption>Baseline — open</figcaption></figure>
  <figure><img src="p1-open.jpg"><figcaption>P1 — open</figcaption></figure></div></section>
  <section><h2>02 · Closed cover</h2><div class="pair">
  <figure><img src="before-closed.jpg"><figcaption>Baseline — closed</figcaption></figure>
  <figure><img src="p1-closed.jpg"><figcaption>P1 — closed</figcaption></figure></div></section></body></html>`
  await fs.writeFile(out+'/index.html',html)
  console.log('P1_WEBGL_VISUAL_QA_SUCCESS',JSON.stringify(report))
}catch(error){
  console.error('P1_WEBGL_VISUAL_QA_FAILURE',error)
  await fs.writeFile(out+'/failure.txt',String(error)+'\n'+stderr)
  process.exitCode=1
}finally{
  if(browser)await browser.close()
  proc.kill('SIGTERM')
}
