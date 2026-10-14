import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {chromium} from 'playwright'

const output='dist/corner-regression'
await fs.mkdir(output,{recursive:true})
const preview=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{stdio:['ignore','pipe','pipe']})
let stderr=''
preview.stderr.on('data',d=>stderr+=String(d))
let browser
const result={}
try{
  let ready=false
  for(let i=0;i<65;i++){
    try{const r=await fetch('http://127.0.0.1:4173/');if(r.ok){ready=true;break}}catch{}
    await delay(300)
  }
  if(!ready)throw Error('Preview server unavailable '+stderr)
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']})
  for(const [name,flag] of [['current',''],['pr35','&cornerFit=spineTrim']]){
    const page=await browser.newPage({viewport:{width:960,height:740},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    await page.goto('http://127.0.0.1:4173/?codec=meshopt&qa=1&props=off&look=hero&lightPass=p1&cameraPass=front&fps=24&dpr=1'+flag,{waitUntil:'domcontentloaded',timeout:75000})
    await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady && window.__TEST_STAGE__?.getIntroState?.()==='completed',null,{timeout:180000,polling:500})
    await page.evaluate(()=>{
      const ctl=window.__TEST_STAGE__
      ctl.playIntro()
      window.__DEBUG_INTRO_TL__.pause(0)
      Object.assign(ctl.intro.poseRef.current,{posX:12.3,posY:94,posZ:82,rotX:34,rotY:0,rotZ:0,scale:.59})
      ctl.intro.coverOpenRef.current.val=0
      ctl.intro.flipCascadeRef.current.val=0
      ctl.intro.displayedCascadeRef.current.val=0
    })
    await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===0 &&
      window.__TEST_STAGE__?.getIntroState?.()==='playing',null,{timeout:120000,polling:350})
    await page.waitForTimeout(800)
    const data=await page.evaluate(()=>({
      repair:window.__P3_SPINE_TRIM_REPORT__||null,
      shell:window.__CLOSED_SHELL_ALIGNMENT__||null,
      bookRotation:window.__DEBUG_BASE_RIG__?.rotation?.toArray()?.slice(0,3).map(v=>v*180/Math.PI),
      view:window.__LUMISLE_HERO_FRAMING__||null
    }))
    if(name==='pr35'&&!(data.repair?.removed>1000))throw Error('PR35 did not trim spine mesh '+JSON.stringify(data))
    if(name==='current'&&data.repair)throw Error('Control unexpectedly patched')
    if(errors.length)throw Error('Page errors '+name+' '+errors.join(' / '))
    const full=await page.screenshot({path:output+'/'+name+'-full.jpg',type:'jpeg',quality:93,timeout:100000})
    await page.screenshot({path:output+'/'+name+'-corner.jpg',type:'jpeg',quality:94,clip:{x:330,y:330,width:390,height:335},timeout:100000})
    result[name]={...data,errors,bytes:full.length}
    await page.close()
    console.log('P5_CORNER_REGRESSION_CAPTURE',name,JSON.stringify(result[name]))
  }
  await fs.writeFile(output+'/report.json',JSON.stringify(result,null,2))
  const html=`<!doctype html><html lang="zh"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>左下角穿模 — 回归检查</title><style>body{font-family:system-ui;background:#181513;color:#efe6d5;margin:0;padding:32px}main{max-width:1200px;margin:auto}h1{font-weight:500;font-size:26px}p{color:#beb5a6}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;margin:20px 0 40px}figure{margin:0}img{width:100%;border-radius:8px}figcaption{padding:8px}a{color:#ecc597}@media(max-width:700px){section{grid-template-columns:1fr}}</style></head><body><main><h1>书本左下角：当前 vs 历史 PR #35</h1><p>960×740 · 相同书本姿态(34°,0°,0°) · 同镜头，同光照 · 封面完全闭合</p><h2>左下角放大</h2><section><figure><img src="current-corner.jpg"><figcaption>当前代码：存在金属重叠</figcaption></figure><figure><img src="pr35-corner.jpg"><figcaption>历史 PR #35：仅修书脊末端</figcaption></figure></section><h2>完整画面</h2><section><figure><img src="current-full.jpg"><figcaption>当前</figcaption></figure><figure><img src="pr35-full.jpg"><figcaption>PR #35</figcaption></figure></section><p><a href="report.json">真实几何修改统计 / 测试报告</a></p></main></body></html>`
  await fs.writeFile(output+'/index.html',html)
  console.log('P5_CORNER_REGRESSION_READY',JSON.stringify({removed:result.pr35.repair.removed,originalTrim:result.current.repair,cameraEqual:JSON.stringify(result.current.view)===JSON.stringify(result.pr35.view)}))
}catch(e){
  console.error('P5_CORNER_REGRESSION_FAIL',e)
  await fs.writeFile(output+'/failure.txt',String(e)+'\n'+stderr)
  process.exitCode=1
}finally{
  if(browser)await browser.close()
  preview.kill('SIGTERM')
}
