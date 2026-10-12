import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'

const out='dist/p6-review'
await fs.mkdir(out,{recursive:true})
const proc=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{stdio:['ignore','pipe','pipe']})
let logs=''
proc.stderr.on('data',x=>logs+=String(x))
let browser
const report={}
try{
  let up=false
  for(let i=0;i<100;i++){
    try{if((await fetch('http://127.0.0.1:4173/')).ok){up=true;break}}catch{}
    await sleep(250)
  }
  if(!up)throw Error('Vite server unavailable: '+logs)
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']})
  for(const [name,flag] of [['baseline',''],['heirloom','&visualPass=heirloom']]){
    const page=await browser.newPage({viewport:{width:1100,height:790},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    const url='http://127.0.0.1:4173/?look=hero&lightPass=p1&cameraPass=front&codec=meshopt&qa=1&props=off&fps=24&dpr=1'+flag
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:70000})
    await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady && window.__TEST_STAGE__?.getIntroState?.()==='completed',null,{timeout:180000,polling:500})
    await page.waitForTimeout(1200)
    const open=await page.evaluate(()=>({
      photoTextures:window.__INTRO_FRAME_ATOMIC__||null,
      trim:window.__P6_SPINE_TRIM__||null,
      camera:window.__LUMISLE_HERO_FRAMING__||null,
      rootPose:window.__DEBUG_BASE_RIG__?.rotation.toArray().slice(0,3),
    }))
    // Inspect actual material name (mapped to the photos), not only the URL.
    open.materials=await page.evaluate(()=>{
      let names=[]
      window.__SCENE__?.traverse(x=>{
        if(!x.isMesh)return
        const mats=Array.isArray(x.material)?x.material:[x.material]
        for(const mat of mats)if(mat?.map?.name&&
          (mat.map.name.startsWith('Heirloom')||mat.map.name.startsWith('Reframed')))
          names.push(mat.map.name)
      })
      return [...new Set(names)].slice(0,10)
    })
    if(name==='heirloom'&&!open.materials.some(x=>x.startsWith('Heirloom')))
      throw Error('Heirloom page textures never reached WebGL material: '+JSON.stringify(open))
    if(name==='heirloom'&&open.trim?.removed!==7182)
      throw Error('Historical spine repair not active: '+JSON.stringify(open))
    if(name==='baseline'&&open.trim)throw Error('Baseline was modified')
    const img=await page.screenshot({path:out+'/'+name+'-open.jpg',type:'jpeg',quality:90,timeout:100000})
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
      window.__TEST_STAGE__?.getIntroState?.()==='playing',null,{timeout:100000,polling:350})
    await page.waitForTimeout(650)
    const closed=await page.screenshot({path:out+'/'+name+'-closed.jpg',type:'jpeg',quality:90,timeout:100000})
    report[name]={...open,openBytes:img.length,closedBytes:closed.length,closedState:await page.evaluate(()=>window.__CLOSED_SHELL_ALIGNMENT__),errors}
    if(errors.length)throw Error('Browser JS errors for '+name+': '+errors.join(', '))
    console.log('P6_WEBGL_CAPTURE',name,JSON.stringify(report[name]))
    await page.close()
  }
  await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2))
  const html=`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>P6 — Heirloom redesign comparison</title><style>body{margin:0;background:#1b1916;color:#e7dece;font:15px system-ui;padding:28px}main{max-width:1360px;margin:auto}h1{font:500 40px Georgia,serif}p{color:#b6afa3;line-height:1.6}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-bottom:48px}figure{margin:0}img{width:100%;border-radius:9px}figcaption{padding:12px 0;color:#cfc8bd}a{color:#edcc8f}@media(max-width:760px){section{grid-template-columns:1fr}}</style><main><p>P6 / VISUAL RE-ART-DIRECTION</p><h1>Before — Heirloom</h1><p>相同书本/镜头/姿态/图片素材。P6 改变内页印刷布局、主体画面占比、书脊终端几何，非仅调整灯光数值。</p><p><a href="/?look=hero&lightPass=p1&cameraPass=front">原版交互</a> · <a href="/?look=hero&lightPass=p1&cameraPass=front&visualPass=heirloom">新版交互</a> · <a href="report.json">WebGL 验证</a></p><h2>01 / Open</h2><section><figure><img src="baseline-open.jpg"><figcaption>Baseline</figcaption></figure><figure><img src="heirloom-open.jpg"><figcaption>Heirloom P6</figcaption></figure></section><h2>02 / Closed</h2><section><figure><img src="baseline-closed.jpg"><figcaption>Baseline</figcaption></figure><figure><img src="heirloom-closed.jpg"><figcaption>Heirloom P6</figcaption></figure></section></main>`
  await fs.writeFile(out+'/index.html',html)
  console.log('P6_WEBGL_VISUAL_QA_SUCCESS',JSON.stringify({baseline:report.baseline.materials,heirloom:report.heirloom.materials,facesTrimmed:report.heirloom.trim?.removed}))
}catch(e){
  console.error('P6_WEBGL_VISUAL_QA_FAILURE',e)
  await fs.writeFile(out+'/failure.txt',String(e)+'\n'+logs)
  process.exitCode=1
}finally{
  if(browser)await browser.close()
  proc.kill('SIGTERM')
}
