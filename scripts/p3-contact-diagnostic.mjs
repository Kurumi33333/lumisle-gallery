// Isolated P3 WebGL contact diagnosis; published only on experiment branch.
import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'
const target='dist/qa-contact'
await fs.mkdir(target,{recursive:true})
const processServer=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{stdio:'ignore',env:process.env})
const base='http://127.0.0.1:4173'
let browser
try{
  for(let n=0;n<60;n++){try{if((await fetch(base)).ok)break}catch{}await sleep(500)}
  browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:960,height:740},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(base+'/?codec=meshopt&qa=1&props=off&look=hero&fps=24&dpr=1',{waitUntil:'domcontentloaded',timeout:90000})
  await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady && window.__TEST_STAGE__?.getIntroState?.()==='completed' && window.__P3_CONTACT_QA__,null,{timeout:180000,polling:800})
  await page.evaluate(()=>{
    const s=window.__TEST_STAGE__
    s.playIntro()
    window.__DEBUG_INTRO_TL__.pause(0)
    Object.assign(s.intro.poseRef.current,{posX:12.3,posY:94,posZ:82,rotX:34,rotY:-4.5,rotZ:-2.2,scale:.59})
    s.intro.coverOpenRef.current.val=0
    s.intro.flipCascadeRef.current.val=0
    s.intro.displayedCascadeRef.current.val=0
  })
  await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===0 && window.__TEST_STAGE__?.getIntroState?.()==='playing',null,{timeout:90000,polling:700})
  await page.waitForTimeout(650)
  const report=await page.evaluate(()=>{
    const api=window.__P3_CONTACT_QA__
    const bounds=api.bounds()
    const minX=Math.min(...Object.values(bounds).filter(Boolean).map(b=>b.min[0]))
    const maxY=Math.max(...Object.values(bounds).filter(Boolean).map(b=>b.max[1]))
    const samples=[]
    // Lower left projected edge of the closed cover in the accepted still.
    for(const dy of [10,25,45,65,90,120]){
      for(const dx of [0,12,25,45,70,100]){
        const x=Math.round(minX+dx),y=Math.round(maxY-dy)
        if(x<0||x>=960||y<0||y>=740)continue
        const hits=api.pick(x,y)
        if(hits.length)samples.push({pixel:[x,y],hits:hits.slice(0,5)})
      }
    }
    // Known protruding pixels from earlier exact-pose frame studies.
    const landmarks=[[444,559],[450,569],[455,576],[461,579],[468,572],
      [475,574],[488,570],[492,583],[502,580],[506,577],
      [480,566],[495,562],[455,555],[470,560],[482,559]]
    const fixedHits=landmarks.map(([x,y])=>({pixel:[x,y],hits:api.pick(x,y)}))
    return {bounds,minX,maxY,samples,fixedHits,visible:api.getVisible(),shell:window.__CLOSED_SHELL_ALIGNMENT__}
  })
  console.log('P3_CONTACT_MESH_HITS',JSON.stringify(report))
  const shots={}
  const names=[['baseline',null],['without-back','BackCoverSculpt'],['without-front','FrontCoverSculpt'],['without-spine','ClosedSpine']]
  for(const [label,part] of names){
    if(part)await page.evaluate(p=>window.__P3_CONTACT_QA__.setVisible(p,false),part)
    await page.waitForTimeout(400)
    const path=target+'/'+label+'.jpg'
    const buf=await page.screenshot({path,type:'jpeg',quality:86,timeout:100000})
    shots[label]=buf.length
    if(part)await page.evaluate(p=>window.__P3_CONTACT_QA__.setVisible(p,true),part)
    if(buf.length<12000)throw new Error('Empty screenshot '+label)
  }
  const crop={x:Math.max(0,Math.min(720,Math.round(report.minX-40))),y:Math.max(0,Math.min(480,Math.round(report.maxY-230))),width:240,height:260}
  // Full-size diagnostic shots are already saved; a second clipped WebGL screenshot
  // was occasionally timing out at Playwright's default 30s after four captures.
  // Crop is metadata only, so the successful A/B images always deploy.
  await fs.writeFile(target+'/report.json',JSON.stringify({report,shots,crop,errors},null,2))
  // Candidate QA: same 960x740 lens, same stopped cover pose, but BOTH
  // actual back and spine metal are locally rebuilt at ray-measured corners.
  // This is only a preview; compare the same pixels before approval.
  try{
    await page.goto(base+'/?codec=meshopt&qa=1&props=off&look=hero&fps=24&dpr=1&cornerFit=spineSurgery',
      {waitUntil:'domcontentloaded',timeout:90000})
    await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady &&
      window.__TEST_STAGE__?.getIntroState?.()==='completed',null,
      {timeout:180000,polling:850})
    await page.evaluate(()=>{
      const s=window.__TEST_STAGE__
      s.playIntro()
      window.__DEBUG_INTRO_TL__.pause(0)
      Object.assign(s.intro.poseRef.current,{
        posX:12.3,posY:94,posZ:82,rotX:34,rotY:-4.5,rotZ:-2.2,scale:.59
      })
      s.intro.coverOpenRef.current.val=0
      s.intro.flipCascadeRef.current.val=0
      s.intro.displayedCascadeRef.current.val=0
    })
    await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===0 &&
      window.__TEST_STAGE__?.getIntroState?.()==='playing',
      null,{timeout:90000,polling:800})
    await page.waitForTimeout(500)
    const candidateStats=await page.evaluate(()=>window.__P3_SPINE_ISLAND_REPORT__)
    if(!(candidateStats?.cutFaces>1000&&candidateStats?.cutFaces<3501))
      throw Error('Spine connected-component surgery scope invalid: '+JSON.stringify(candidateStats))
    const candidate=await page.screenshot({path:target+'/contact.jpg',type:'jpeg',
      quality:88,timeout:100000})
    shots.contact=candidate.length
    await fs.writeFile(target+'/contact-report.json',JSON.stringify({candidateStats,
      screenshotBytes:candidate.length},null,2))
    console.log('P3_SPINE_ISLAND_CANDIDATE',JSON.stringify({candidateStats,bytes:candidate.length}))
  }catch(err){
    await fs.writeFile(target+'/candidate-failure.txt',String(err))
    console.warn('P3_SPINE_ISLAND_CANDIDATE_PENDING_QA',String(err))
  }
  if(errors.length)throw new Error('JS errors '+JSON.stringify(errors))
  console.log('P3_CONTACT_DIAGNOSTIC_DONE',JSON.stringify({shots,crop,errors}))
} catch(e){
  await fs.writeFile(target+'/failure.txt',String(e))
  console.error('P3_CONTACT_DIAGNOSTIC_FAILED',e)
  process.exitCode=1
} finally {
  if(browser)await browser.close()
  processServer.kill('SIGTERM')
}
