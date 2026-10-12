// Independent rendering QA: compare terminal metal culling profiles on real GLB.
// Never intended as shipped runtime code. Every variant starts from identical
// indexed geometry, camera pose and source assets.
import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'

const target='dist/qa-endcap'
await fs.mkdir(target,{recursive:true})
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{stdio:'ignore',env:process.env})
let browser
try {
 for(let i=0;i<60;i++){try{if((await fetch('http://127.0.0.1:4173/')).ok)break}catch{}await sleep(400)}
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']})
 const page=await browser.newPage({viewport:{width:960,height:740},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.goto('http://127.0.0.1:4173/?codec=meshopt&qa=1&props=off&look=hero&fps=24&dpr=1',{waitUntil:'domcontentloaded',timeout:90000})
 await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady&&window.__TEST_STAGE__?.getIntroState?.()==='completed',null,{timeout:180000,polling:800})
 await page.evaluate(()=>{
   const s=window.__TEST_STAGE__
   s.playIntro(); window.__DEBUG_INTRO_TL__.pause(0)
   Object.assign(s.intro.poseRef.current,{posX:12.3,posY:94,posZ:82,rotX:34,rotY:-4.5,rotZ:-2.2,scale:.59})
   s.intro.coverOpenRef.current.val=0
   s.intro.flipCascadeRef.current.val=0
   s.intro.displayedCascadeRef.current.val=0
 })
 await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===0&&window.__TEST_STAGE__?.getIntroState?.()==='playing',null,{timeout:100000,polling:700})
 await page.waitForTimeout(750)
 const tests=[
   ['baseline',{}],
   ['spine-low-tight',{spine:{z:.91,y:-.045}}],
   ['spine-low-mid',{spine:{z:.88,y:0}}],
   ['spine-low-wide',{spine:{z:.85,y:.045}}],
   ['rear-low',{back:{z:.91,y:0}}],
   ['both-low',{spine:{z:.88,y:.015},back:{z:.94,y:0}}],
   ['both-wide',{spine:{z:.82,y:.05},back:{z:.85,y:.025}}],
   ['tip-all',{spine:{z:.92,y:1}}],
 ]
 const report={}
 for (const [name,settings] of tests){
   const res=await page.evaluate(settings=>{
      const scene=window.__SCENE__
      const nodes={spine:scene.getObjectByName('ClosedSpine'),back:scene.getObjectByName('BackCoverSculpt')}
      const out={}
      for(const [part,node] of Object.entries(nodes)){
        const m=[]
        node.traverse(o=>{if(o.isMesh && o.geometry?.index) m.push(o)})
        out[part]=[]
        for(const mesh of m){
          if(!mesh.userData.p3OriginalGeometry)mesh.userData.p3OriginalGeometry=mesh.geometry
          const original=mesh.userData.p3OriginalGeometry
          const old=mesh.geometry
          if(!settings[part]){
            mesh.geometry=original
            if(old!==original)old.dispose()
            continue
          }
          const target=settings[part]
          const g=original.clone()
          const indices=g.index.array
          const p=g.getAttribute('position')
          let removed=0
          for(let i=0;i<indices.length;i+=3){
            const a=indices[i],b=indices[i+1],c=indices[i+2]
            const z=Math.max(p.getZ(a),p.getZ(b),p.getZ(c))
            const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
            if(z>target.z && y<target.y){
              indices[i+1]=a;indices[i+2]=a;removed++
            }
          }
          g.index.needsUpdate=true
          mesh.geometry=g
          if(old!==original)old.dispose()
          out[part].push({mesh:mesh.name,removed,faces:indices.length/3,
            positionType:p.array.constructor.name,normalized:p.normalized})
        }
      }
      return out
   },settings)
   await page.waitForTimeout(420)
   const im=await page.screenshot({path:target+'/'+name+'.jpg',type:'jpeg',quality:88,timeout:100000})
   if(im.length<12000)throw new Error('Empty candidate '+name)
   report[name]={settings,meshes:res,bytes:im.length}
   console.log('P3_ENDCAP_CASE',name,JSON.stringify(res))
 }
 // Verify that the *application* URL flag reproduces the same frame as
 // spine-low-mid. This catches wiring/clone/decoder differences missed by
 // editing the scene directly inside Playwright.
 await page.goto('http://127.0.0.1:4173/?codec=meshopt&qa=1&props=off&look=hero&fps=24&dpr=1&cornerFit=spineTrim',
   {waitUntil:'domcontentloaded',timeout:90000})
 await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady &&
   window.__TEST_STAGE__?.getIntroState?.()==='completed',
   null,{timeout:180000,polling:750})
 const wired=await page.evaluate(()=>{
   const s=window.__TEST_STAGE__
   s.playIntro();window.__DEBUG_INTRO_TL__.pause(0)
   Object.assign(s.intro.poseRef.current,{posX:12.3,posY:94,posZ:82,rotX:34,rotY:-4.5,rotZ:-2.2,scale:.59})
   s.intro.coverOpenRef.current.val=0
   s.intro.flipCascadeRef.current.val=0
   s.intro.displayedCascadeRef.current.val=0
   return window.__P3_SPINE_TRIM_REPORT__
 })
 if(wired?.removed!==report['spine-low-mid'].meshes.spine.reduce((n,x)=>n+x.removed,0))
   throw new Error('P3 deployed trim mismatch '+JSON.stringify(wired))
 await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===0 &&
   window.__TEST_STAGE__?.getIntroState?.()==='playing',
   null,{timeout:90000,polling:750})
 await page.waitForTimeout(700)
 const wiredImage=await page.screenshot({path:target+'/spine-trim-wired.jpg',type:'jpeg',quality:88,timeout:100000})
 if(wiredImage.length<12000)throw new Error('P3 wired repair screenshot empty')
 report['spine-trim-wired']={wired,bytes:wiredImage.length}
 // Open-cover regression: the closed spine must go away at the transition;
 // the photo/page rig is untouched.
 await page.evaluate(()=>{window.__TEST_STAGE__.intro.coverOpenRef.current.val=.65})
 await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase>.6,
   null,{timeout:30000,polling:500})
 const opened=await page.evaluate(()=>({
   ease:window.__CLOSED_SHELL_ALIGNMENT__?.coverEase,
   closedSpineVisible:window.__SCENE__?.getObjectByName('ClosedSpine')?.visible,
   alignment:window.__CLOSED_SHELL_ALIGNMENT__,
 }))
 if(opened.closedSpineVisible!==false)throw new Error('P3 closed spine remained visible after open')
 report['open-transition']={opened}
 await fs.writeFile(target+'/report.json',JSON.stringify({report,errors},null,2))
 if(errors.length)throw new Error('JS errors: '+errors.join('; '))
 console.log('P3_ENDCAP_SWEEP_SUCCESS',Object.keys(report).length)
}catch(e){
 await fs.writeFile(target+'/failure.txt',String(e))
 console.error('P3_ENDCAP_SWEEP_FAILURE',e)
 process.exitCode=1
}finally{
 if(browser)await browser.close()
 server.kill('SIGTERM')
}
