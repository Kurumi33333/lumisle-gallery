import fs from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright'

const dir = 'dist/camera-review'
await fs.mkdir(dir, {recursive:true})
const server = spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--port','4173','--host','127.0.0.1'],{stdio:'ignore'})
let browser
try {
  let up=false
  for(let i=0;i<100;i++){
    try {const r=await fetch('http://127.0.0.1:4173');if(r.ok){up=true;break}}catch{}
    await sleep(250)
  }
  if(!up)throw Error('Preview unavailable')
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
  const report={}
  for(const [label,extra] of [['before',''],['oblique','&cameraPass=oblique']]){
    const page=await browser.newPage({viewport:{width:1100,height:790},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',err=>errors.push(String(err)))
    await page.goto('http://127.0.0.1:4173/?look=hero&lightPass=p1&qa=1&codec=meshopt&props=off&fps=24&dpr=1'+extra,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady && window.__TEST_STAGE__?.getIntroState?.()==='completed',null,{timeout:180000})
    await page.waitForTimeout(1200)
    const info=await page.evaluate(()=>{
      const meshes=[]
      window.__SCENE__?.traverse(obj=>{
        if(obj.isMesh && obj.material && meshes.length<35){
          const material=Array.isArray(obj.material)?obj.material[0]:obj.material
          if(material?.isMeshStandardMaterial)meshes.push({name:obj.name,mat:material.name,
            roughness:material.roughness,metalness:material.metalness,
            roughnessMap:!!material.roughnessMap,metalnessMap:!!material.metalnessMap,
            env:material.envMapIntensity})
        }
      })
      return {framing:window.__LUMISLE_HERO_FRAMING__,pmrem:window.__LUMISLE_REFLECTION_STUDIO__,meshes}
    })
    await page.screenshot({path:dir+'/'+label+'.jpg',type:'jpeg',quality:88,timeout:100000})
    report[label]={...info,errors}
    await page.close()
  }
  await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2))
  console.log('CAMERA_QA_RESULT',JSON.stringify(report).slice(0,8000))
  if(report.before.errors.length||report.oblique.errors.length)throw Error('Page errors')
  if(report.before.framing?.cameraPass==='oblique'||report.oblique.framing?.cameraPass!=='oblique')throw Error('Camera A/B switch failed')
}catch(e){console.error('CAMERA_QA_FAILURE',e);process.exitCode=1}
finally{if(browser)await browser.close();server.kill('SIGTERM')}
