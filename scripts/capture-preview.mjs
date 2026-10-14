import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
const origin = 'http://127.0.0.1:4173'
const server = spawn(process.execPath,
  ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
  { stdio: ['ignore', 'pipe', 'pipe'] })
server.stderr.on('data', (b) => console.log('[visual-qa] vite:', String(b).slice(0,240)))
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms))
let browser
try {
  let ready=false
  for(let i=0;i<60;i++){
    try{const r=await fetch(origin);if(r.ok){ready=true;break}}catch{}
    await sleep(500)
  }
  if(!ready)throw new Error('Vite preview did not start')
  browser=await chromium.launch({headless:true,args:[
    '--no-sandbox','--disable-dev-shm-usage',
    '--use-gl=angle','--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--enable-webgl'
  ]})
  const page=await browser.newPage({viewport:{width:1500,height:815},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror', e=>errors.push(String(e).slice(0,250)))
  page.on('console', msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,240))})
  page.on('requestfailed',req=>errors.push('REQUEST '+req.url().split('/').slice(-2).join('/')+' '+req.failure()?.errorText))
  const requestedCodec = process.env.LUMISLE_QA_CODEC
  const qaCodec = requestedCodec === 'shared' || requestedCodec === 'combo' ? requestedCodec : 'meshopt'
  console.log('[visual-qa] CODEC '+qaCodec)
  await page.goto(origin+'/?codec='+qaCodec+'&qa=1&leather=1k',{waitUntil:'domcontentloaded',timeout:30000})
  await page.waitForFunction(()=>window.__CODEC_BENCH__?.bookRigMountedMs,{timeout:45000}).catch(()=>{})
  // SceneStage can invoke playIntro after first mount. Force a settled, open
  // state repeatedly until React commits the completion state.
  let introCheck={}
  for(let k=0;k<16;k++){
    introCheck=await page.evaluate(()=>{
      window.__TEST_STAGE__?.skipIntro?.()
      const x=window.__TEST_STAGE__?.intro
      return {state:window.__TEST_STAGE__?.getIntroState?.(),
        cover:x?.coverOpenRef?.current?.val,
        pose:x?.poseRef?.current}
    })
    if(introCheck.state==='completed' && introCheck.cover===1)break
    await page.waitForTimeout(350)
  }
  console.log('[visual-qa] INTRO '+JSON.stringify(introCheck))
  // Frame pacing instrumentation on the *same* browser and viewport. Software
  // rasterizer values are only comparative, not representative of client GPU.
  const pacing = await page.evaluate(() => new Promise(resolve => {
    const delta = []
    let last = 0
    const start = performance.now()
    function sample(now) {
      if (last) delta.push(now-last)
      last = now
      if (now-start >= 1250) {
        const sorted = [...delta].sort((a,b)=>a-b)
        resolve({frames:delta.length,fps:Math.round(delta.length/((now-start)/1000)),
          medianFrameMs:+(sorted[Math.floor(sorted.length/2)]||0).toFixed(1),
          p95FrameMs:+(sorted[Math.floor(sorted.length*.95)]||0).toFixed(1)})
      } else requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  }))
  console.log('[visual-qa] PACING '+JSON.stringify(pacing))
  // Require actual loaded meshes for all five props: book-only screenshots
  // were being incorrectly accepted while asynchronous model loading lagged.
  const allReady = await page.waitForFunction(() => {
    const scene = window.__SCENE__
    if (!scene) return false
    return ['cameraRig','bookStackRig','penLetterRig','candleRig','plantRig']
      .every(name => {
        const group = scene.getObjectByName(name)
        if (!group) return false
        let meshes=0
        group.traverse(node => { if(node.isMesh) meshes++ })
        return meshes > 0
      })
  }, null, {timeout:55000, polling:400}).then(()=>true).catch(()=>false)
  if(!allReady) {
    const debug = await page.evaluate(() => {
      const scene=window.__SCENE__
      const rigs=['cameraRig','bookStackRig','penLetterRig','candleRig','plantRig']
      return {
        sceneMounted:!!scene, model:window.__CODEC_BENCH__,
        ready:window.__LUMISLE_LOAD_STATE__,
        props:window.__SCENE_PROPS_METRICS__,
        rigs:rigs.map(name=>{
          const g=scene?.getObjectByName(name)
          let meshes=0;g?.traverse(x=>{if(x.isMesh)meshes++})
          return {name,exists:!!g,meshes,childCount:g?.children?.length}
        })
      }
    })
    console.log('[visual-qa] NOT_READY '+JSON.stringify(debug))
    console.log('[visual-qa] PAGE_ERRORS '+JSON.stringify(errors.slice(-20)))
  }
  await page.waitForTimeout(1500)


  const telemetry=await page.evaluate(()=>{
    let nodes=0,meshes=0
    window.__SCENE__?.traverse(o=>{nodes++;if(o.isMesh)meshes++})
    const resources=performance.getEntriesByType('resource')
      .filter(x=>/\.glb|\.gltf|\.jpg/.test(x.name))
      .map(x=>({name:x.name.split('/').pop(),status:x.responseStatus,end:Math.round(x.responseEnd)}))
    return {nodes,meshes,modelStatus:window.__CODEC_BENCH__,resources:resources.slice(-30)}
  })
  console.log('[visual-qa] TELEMETRY '+JSON.stringify(telemetry).slice(0,7000))
  console.log('[visual-qa] ERRORS '+JSON.stringify(errors.slice(-12)))
  const rigState=await page.evaluate(() => {
    const names=['BaseBookRig','BreathingBookRig','LeftWing','RightWing','FrontCoverSculpt','ClosedSpine','OpenGutter','LeftPageBlock','RightPageBlock','CameraRig','BookStackRig','PenLetterRig','CandleRig','PlantRig']
    const nodes={}
    for (const name of names) {
      const o=window.__SCENE__?.getObjectByName(name)
      nodes[name]=o?{visible:o.visible,children:o.children.length,position:o.position.toArray().map(x=>+x.toFixed(4)),rotation:o.rotation.toArray().slice(0,3).map(x=>+x.toFixed(4))}:null
    }
    return {nodes,intro:window.__TEST_STAGE__?.getIntroState?.(),
      cover:window.__TEST_STAGE__?.intro?.coverOpenRef?.current?.val}
  })
  console.log('[visual-qa] RIGS '+JSON.stringify(rigState))
  const view=await page.evaluate(()=>{
    const {scene,camera}=window.__RENDER_QA__||{}
    if(!scene||!camera)return {}
    const result={}
    for(const name of ['cameraRig','bookStackRig','penLetterRig','candleRig','plantRig']){
      const rig=scene.getObjectByName(name)
      if(!rig){result[name]={missing:true};continue}
      rig.updateWorldMatrix(true,true)
      const origin=rig.getWorldPosition(rig.position.clone())
      const projected=origin.clone().project(camera)
      let meshes=0;rig.traverse(o=>{if(o.isMesh)meshes++})
      result[name]={ndc:projected.toArray().map(v=>+v.toFixed(3)),meshes}
    }
    return result
  })
  console.log('[visual-qa] PROP_VIEW '+JSON.stringify(view))
  try {
    await page.evaluate(() => {
      const {gl,scene,camera}=window.__RENDER_QA__||{}
      if (gl && scene && camera) { gl.render(scene,camera); gl.render(scene,camera) }
    })
    await page.waitForTimeout(1200)
  }catch(e){ console.log('[visual-qa] Force render issue '+String(e)) }
  console.log('[visual-qa] Starting CDP direct screenshot 1500x815')
  const client = await page.context().newCDPSession(page)
  // Playwright page.screenshot() synchronizes fonts and animation frames.
  // On GitHub's software WebGL runner that can wait 90s even when the
  // 32-bone scene is ready. Use Chrome's direct compositor snapshot, which
  // already works for the settled hero above. Pose validation still happens
  // against the *actual* skinned bones immediately before each capture.
  async function captureReviewFrame(label, quality = 42) {
    const result = await client.send('Page.captureScreenshot', {
      format: 'jpeg', quality, fromSurface: true, captureBeyondViewport: false,
    })
    const buffer = Buffer.from(result.data, 'base64')
    if (buffer.length < 10000 ||
        buffer[0] !== 0xff || buffer[1] !== 0xd8 ||
        buffer[buffer.length - 2] !== 0xff || buffer[buffer.length - 1] !== 0xd9) {
      throw new Error('Invalid or incomplete CDP JPEG (' + label + '): ' + buffer.length)
    }
    return buffer
  }
  let data
  try {
    const shot = await client.send('Page.captureScreenshot',{
      format:'jpeg',quality:37,fromSurface:true,captureBeyondViewport:false
    })
    data = Buffer.from(shot.data,'base64')
  } catch(e) {
    console.log('[visual-qa] CDP failed, falling back to Playwright: '+String(e))
    data = await page.screenshot({type:'jpeg',quality:30,fullPage:false,timeout:90000,animations:'disabled'})
  }
  fs.writeFileSync('dist/photographic-stage-v1-review.jpg',data)
  fs.writeFileSync('dist/photographic-stage-v1-qa.json',JSON.stringify({
    timestamp:new Date().toISOString(),
    viewport:{width:1500,height:815},
    intro:introCheck,props:await page.evaluate(()=>window.__SCENE_PROPS_METRICS__||{}),
    errors,telemetry,rigState,view,allReady
  },null,2))
  console.log('[visual-qa] '+(allReady?'VERIFIED':'FAILED')+' five props / 1500x815 screenshot recorded')
  console.log('[visual-qa] SCREENSHOT '+data.length+' bytes /scene-props-v2-review.jpg')
  // Dump a reduced exact original album page to assess PHOTO vs TEXT bounds before
  // touching its baked raster design. This does not change production assets.
  const pageTexturePreview=await page.evaluate(async()=>{
    const img=new Image()
    img.src='/textures/album/page_01.jpg'
    await img.decode()
    const c=document.createElement('canvas')
    c.width=480
    c.height=Math.round(480*img.naturalHeight/img.naturalWidth)
    c.getContext('2d').drawImage(img,0,0,c.width,c.height)
    return c.toDataURL('image/jpeg',0.42).split(',')[1]
  }).catch(()=>null)
  if(pageTexturePreview){
    const raw=Buffer.from(pageTexturePreview,'base64')
    fs.writeFileSync('dist/album-page01-source-review.jpg',raw)
    for(let i=0;i<pageTexturePreview.length;i+=1700){
      console.log('[album-jpeg] '+(i/1700)+':'+pageTexturePreview.slice(i,i+1700))
    }
  }
  // Mandatory turn-kinematics smoke, separate from costly opt-in screenshots.
  // A settled hero screenshot alone cannot prove the ref-driven skinned page
  // still moves. Exercise both directions and assert the actual bone angle.
  const turnSmoke = []
  for (const dir of [1, -1]) {
    const p = 0.25
    const eased = p * p * (3 - 2 * p)
    const tilt = 0.11
    const expectedAngle = dir > 0
      ? tilt + (Math.PI - 2 * tilt) * eased
      : Math.PI - tilt - (Math.PI - 2 * tilt) * eased
    await page.evaluate((direction) => {
      if (!window.__TEST_STAGE__?.setFlipProgress) {
        throw new Error('Missing flip test API')
      }
      window.__TEST_STAGE__.setFlipProgress(0.25, direction)
    }, dir)
    await page.waitForFunction((expected) => {
      const hero = window.__SCENE__?.getObjectByName('HeroMagicGrimoireAlbum')
      if (!hero) return false
      const pages = []
      hero.traverse((node) => { if (node.isSkinnedMesh) pages.push(node) })
      const activePage = pages.at(-1)
      if (!activePage?.parent?.visible) return false
      const actualAngle = activePage.skeleton?.bones?.[0]?.rotation.z
      return Number.isFinite(actualAngle) &&
        Math.abs(actualAngle - expected) < 0.04
    }, expectedAngle, { timeout: 75000, polling: 250 })
    const actualAngle = await page.evaluate(() => {
      const hero = window.__SCENE__.getObjectByName('HeroMagicGrimoireAlbum')
      const pages = []
      hero.traverse((node) => { if (node.isSkinnedMesh) pages.push(node) })
      return pages.at(-1).skeleton.bones[0].rotation.z
    })
    turnSmoke.push({ direction: dir, progress: p, angleRad: +actualAngle.toFixed(4) })
  }
  await page.evaluate(() => window.__TEST_STAGE__?.setFlipProgress?.(0, 1))
  console.log('[visual-qa] TURN_SMOKE '+JSON.stringify(turnSmoke))

  // Publish midpoint snapshots for reviewing both rotating sheet faces.
  // The base static hero alone cannot verify transition intersections.
  const turnReview = []
  for (const direction of [1, -1]) {
    const label = direction > 0 ? 'forward' : 'backward'
    for (const progress of [0.25, 0.50, 0.75]) {
      await page.evaluate(({ dir, p }) => {
        window.__TEST_STAGE__?.setFlipProgress?.(p, dir)
      }, { dir: direction, p: progress })
      // SwiftShader may render <1fps. A wall-clock sleep does not guarantee
      // React Three Fiber advanced to the requested progress. Previously
      // "50%" screenshots silently contained 25% geometry. Observe the
      // *real* skinned root AND total bend before capturing a frame.
      await page.waitForFunction(({dir,p}) => {
        const hero = window.__SCENE__?.getObjectByName('HeroMagicGrimoireAlbum')
        if(!hero) return false
        const pages=[]
        hero.traverse(node => { if(node.isSkinnedMesh) pages.push(node) })
        const active=pages.at(-1)
        const bones=active?.skeleton?.bones
        if(!bones?.length || !active.parent?.visible) return false
        const tilt=.11, smooth=p*p*(3-2*p)
        const expectedRoot=(dir>0 ? tilt : Math.PI-tilt)+
          (dir>0 ? 1 : -1)*(Math.PI-2*tilt)*smooth
        const expectedCurl=-dir*1.53*Math.pow(Math.sin(Math.PI*p),2)
        const expectedRoll=dir*.17*Math.pow(Math.sin(Math.PI*p),2)
        const actualCurl=bones.slice(1).reduce((sum,b)=>sum+b.rotation.z,0)
        const actualRoll=bones.slice(1).reduce((sum,b)=>sum+b.rotation.x,0)
        return Math.abs(bones[0].rotation.z-expectedRoot)<.025 &&
          Math.abs(actualCurl-expectedCurl)<.05 &&
          Math.abs(actualRoll-expectedRoll)<.03
      }, {dir:direction,p:progress}, {timeout:90000,polling:300})
      await page.evaluate(() => {
        const {gl, scene, camera} = window.__RENDER_QA__ || {}
        if(gl && scene && camera) gl.render(scene,camera)
      })
      const diagnostics = await page.evaluate(() => {
        const hero = window.__SCENE__?.getObjectByName('HeroMagicGrimoireAlbum')
        const leaves = []
        hero?.traverse(node => { if(node.isSkinnedMesh) leaves.push(node) })
        const current = leaves.at(-1)
        const bones = current?.skeleton?.bones
        if(!bones || !current.parent.visible) return null
        const totalCurl = bones.slice(1).reduce((sum,b)=>sum+b.rotation.z,0)
        const totalRoll = bones.slice(1).reduce((sum,b)=>sum+b.rotation.x,0)
        hero.updateWorldMatrix(true,true)
        const root = bones[0].matrixWorld.elements
        const tip = bones.at(-1).matrixWorld.elements
        return {
          cumulativeCurl:+totalCurl.toFixed(4),
          cumulativeRoll:+totalRoll.toFixed(4),
          verticalTipDelta:+(tip[13]-root[13]).toFixed(4),
        }
      })
      if(!diagnostics) throw new Error('Dynamic sheet not visible at '+label+' '+progress)
      if(Math.abs(diagnostics.cumulativeCurl)<0.35)
        throw new Error('Paper remained rigid at '+label+' '+progress+': '+JSON.stringify(diagnostics))
      if(Math.abs(diagnostics.cumulativeRoll)>0.22)
        throw new Error('Paper torsion out of control: '+JSON.stringify(diagnostics))
      const frameNum=Math.round(progress*100)
      const filename='dist/phase2-'+label+'-'+frameNum+'.jpg'
      const shot=await captureReviewFrame(label+'-'+Math.round(progress*100),42)
      if(shot.length<10000)throw new Error('Review screenshot suspiciously empty: '+filename)
      fs.writeFileSync(filename,shot)
      if(frameNum===50) {
        fs.writeFileSync('dist/phase2-midpoint-'+label+'.jpg',shot)
        const encodedFrame=shot.toString('base64')
        for(let i=0;i<encodedFrame.length;i+=1700)
          console.log('[phase2-'+label+'-jpeg] '+String(i/1700).padStart(3,'0')+
            ':'+encodedFrame.slice(i,i+1700))
      }
      turnReview.push({direction,progress,bytes:shot.length,diagnostics,filename})
    }
  }
  console.log('[visual-qa] TURN_REVIEW '+JSON.stringify(turnReview))
  console.log('[visual-qa] TURN_FRAME_SYNC verified all six photos against both root and joint angles')
  await page.evaluate(() => window.__TEST_STAGE__?.setFlipProgress?.(0, 1))
  // Captures and curl telemetry have already been emitted as TURN_REVIEW

  // Physical page-turn regression: do not mistake an intact cover screenshot
  // for proof that the dynamic skinned page still renders at intermediate angles.
  const turnQA=[]
  // Opt-in high-cost software WebGL turn captures: run LUMISLE_TURN_QA=1
  // independently; never stall the ordinary visual preview build.
  if(allReady && process.env.LUMISLE_TURN_QA === '1')for(const progress of [0.25,0.50,0.75]){
    const active=await page.evaluate(p=>{
      const api=window.__TEST_STAGE__
      if(!api?.setFlipProgress)return false
      api.setFlipProgress(p,1)
      return true
    },progress)
    await page.waitForTimeout(800)
    await page.evaluate(()=>{
      const {gl,scene,camera}=window.__RENDER_QA__||{}
      if(gl&&scene&&camera)gl.render(scene,camera)
    })
    const label=Math.round(progress*100)
    const output='dist/photographic-stage-turn-'+label+'.jpg'
    const frame=await captureReviewFrame('optional-turn-'+label,37)
    fs.writeFileSync(output,frame)
    turnQA.push({progress,active,bytes:frame.length})
  }
  await page.evaluate(()=>window.__TEST_STAGE__?.setFlipProgress?.(0,1))
  console.log('[visual-qa] TURN_FRAMES '+JSON.stringify(turnQA))
  // Drive every physical intro slot at a deterministic quarter turn, rather
  // than mistaking a working interactive flip for a working opening cascade.
  await page.evaluate(() => {
    const api=window.__TEST_STAGE__
    api?.playIntro?.()
    window.__DEBUG_INTRO_TL__?.pause()
    if (api?.intro?.coverOpenRef?.current) api.intro.coverOpenRef.current.val=1
  })
  // SwiftShader can block React commit for many seconds. The timeline is
  // paused at t=0, so a 15s wall-clock cutoff was incorrectly failing an
  // otherwise valid intro replay on software renderers.
  await page.waitForFunction(() => window.__TEST_STAGE__?.getIntroState?.()==='playing',
    null,{timeout:90000,polling:400})
  const shadowBefore=await page.evaluate(() => ({
    enabled: window.__RENDER_QA__?.gl?.shadowMap?.enabled,
    intensity: window.__SCENE__?.getObjectByName('CinematicKeySun')?.intensity,
  }))
  if (shadowBefore.enabled!==true || !Number.isFinite(shadowBefore.intensity))
    throw new Error('Missing/stale key light at cinematic restart: '+JSON.stringify(shadowBefore))
  console.log('[visual-qa] INTRO_LIGHT_START '+JSON.stringify(shadowBefore))
  // The old QA sampled ONLY quarter-turns, never f=1/2 where one photo
  // disappears and the next sheet becomes visible. A dropped WebGL frame
  // could therefore skip a whole spread while all former gates passed.
  const introSlots=[]
  // One extra near-terminal frame; compare the landing photo to the final
  // static crown instead of only checking an artificial f=3 end state.
  for(const frame of [0.25,0.99,1.01,1.25,1.99,2.01,2.25,2.995]){
    await page.evaluate((v) => {
      const api=window.__TEST_STAGE__
      api.intro.coverOpenRef.current.val=1
      api.intro.flipCascadeRef.current.val=v
    },frame)
    await page.waitForFunction((target)=>{
      const stage=window.__TEST_STAGE__?.intro
      const displayed=stage?.displayedCascadeRef?.current?.val
      if (!Number.isFinite(displayed) || Math.abs(displayed-target)>.002) return false
      const snapshot=window.__INTRO_FRAME_ATOMIC__
      if(!snapshot || snapshot.phase!=='playing' ||
        Math.abs(snapshot.f-target)>.002 ||
        snapshot.leftTextureId!==snapshot.leftExpectedId ||
        snapshot.rightTextureId!==snapshot.rightExpectedId) return false
      const hero=window.__SCENE__?.getObjectByName('HeroMagicGrimoireAlbum')
      if(!hero)return false
      const leaves=[]
      hero.traverse(o=>{if(o.isSkinnedMesh)leaves.push(o)})
      if(leaves.length!==4)return false
      const active=leaves.slice(0,3).filter(o=>o.parent?.parent?.visible)
      if(active.length!==1)return false
      const fraction=target%1
      // For quarter-turn frames retain the physical 32-bone angle gate.
      if(Math.abs(fraction-.25)<.001)
        return Math.abs(active[0].skeleton.bones[0].rotation.z-2.5751)<.05
      return true
    },frame,{timeout:180000,polling:350})
    await page.evaluate(() => {
      const {gl,scene,camera}=window.__RENDER_QA__||{}
      if(gl&&scene&&camera)gl.render(scene,camera)
    })
    const introShot=await captureReviewFrame('intro-riffle-'+frame,40)
    if(introShot.length<10000)throw new Error('Intro screenshot missing at '+frame)
    fs.writeFileSync('dist/intro-riffle-'+String(frame).replace('.','-')+'.jpg',introShot)
    const photoState=await page.evaluate(()=>window.__INTRO_FRAME_ATOMIC__)
    if(photoState.leftTextureId!==photoState.leftExpectedId ||
      photoState.rightTextureId!==photoState.rightExpectedId)
      throw new Error('INTRO_FRAME_PHOTO_MISMATCH '+JSON.stringify(photoState))
    introSlots.push({f:frame,visibleLeafCount:1,
      progress:+(frame%1).toFixed(3),physicalDirection:'backward',
      screenshotBytes:introShot.length,photoState})
  }
  console.log('[visual-qa] INTRO_RIFFLE_SMOKE '+JSON.stringify(introSlots))
  // Explicit end-of-cinematic equality gate. Previously tests covered three
  // quarter-turns but never the actual state switch that dimmed the book.
  await page.evaluate(() => {
    const intro=window.__TEST_STAGE__?.intro
    if (!intro) throw new Error('No intro test API')
    Object.assign(intro.poseRef.current,{
      posX:12.3,posY:94,posZ:82,rotX:34,rotY:-4.5,rotZ:-2.2,scale:.59
    })
    intro.coverOpenRef.current.val=1
    intro.flipCascadeRef.current.val=3
    intro.lightFactorRef.current.val=1
  })
  const readTerminalState=()=>page.evaluate(() => {
    const scene=window.__SCENE__
    const light=scene?.getObjectByName('BookGlowLight')
    const sun=scene?.getObjectByName('CinematicKeySun')
    const rig=scene?.getObjectByName('BaseBookRig')
    const pageMap=(name)=>{
      const group=scene?.getObjectByName(name)
      const mesh=group?.children?.find(o=>o.isMesh && Array.isArray(o.material))
      return mesh?.material?.[2]?.map?.uuid ?? null
    }
    const leaves=[]
    scene?.getObjectByName('HeroMagicGrimoireAlbum')?.traverse(o=>{
      if(o.isSkinnedMesh && o.parent?.parent?.visible)leaves.push(o.uuid)
    })
    return {phase:window.__TEST_STAGE__?.getIntroState?.(),
      glow:light?.intensity, sun:sun?.intensity,
      shadowMap:window.__RENDER_QA__?.gl?.shadowMap?.enabled,
      left:pageMap('LeftPageBlock'),right:pageMap('RightPageBlock'),
      leaves:leaves.length,pose:rig?.position?.toArray?.()}
  })
  await page.waitForFunction(() => {
    const rig=window.__SCENE__?.getObjectByName('BaseBookRig')
    const glow=window.__SCENE__?.getObjectByName('BookGlowLight')
    return rig && glow && Math.abs(rig.position.y-.094)<.002 &&
      glow.intensity>.4 && glow.intensity<.5
  },null,{timeout:90000,polling:400})
  // The visible, frame-budgeted cascade must truly reach its last sheet.
  // A pure GSAP target of 3 alone is no longer proof of a settled album.
  await page.waitForFunction(() => {
    const v=window.__TEST_STAGE__?.intro?.displayedCascadeRef?.current?.val
    return Number.isFinite(v) && v >= 2.999
  },null,{timeout:180000,polling:350})
  const playingTerminal=await readTerminalState()
  const playingShot=await captureReviewFrame('intro-terminal-playing',40)
  fs.writeFileSync('dist/intro-terminal-playing.jpg',playingShot)
  await page.evaluate(() => window.__TEST_STAGE__?.skipIntro?.())
  await page.waitForFunction(() => window.__TEST_STAGE__?.getIntroState?.()==='completed',
    null,{timeout:90000,polling:400})
  const shadowAfter=await page.evaluate(() => ({
    enabled: window.__RENDER_QA__?.gl?.shadowMap?.enabled,
    intensity: window.__SCENE__?.getObjectByName('CinematicKeySun')?.intensity,
  }))
  if(shadowAfter.enabled!==true || !Number.isFinite(shadowAfter.intensity))
    throw new Error('Shadow pipeline switched at completion: '+JSON.stringify(shadowAfter))
  console.log('[visual-qa] INTRO_LIGHT_END '+JSON.stringify(shadowAfter))
  await page.waitForFunction(() => {
    const rig=window.__SCENE__?.getObjectByName('BaseBookRig')
    const glow=window.__SCENE__?.getObjectByName('BookGlowLight')
    return rig && glow && Math.abs(rig.position.y-.094)<.002 &&
      glow.intensity>.4 && glow.intensity<.5
  },null,{timeout:90000,polling:400})
  const settledTerminal=await readTerminalState()
  const settledShot=await captureReviewFrame('intro-terminal-completed',40)
  fs.writeFileSync('dist/intro-terminal-completed.jpg',settledShot)
  for (const prop of ['left','right','shadowMap','leaves']) {
    if (playingTerminal[prop]!==settledTerminal[prop])
      throw new Error('INTRO_END_FLICKER '+prop+': '+JSON.stringify({playingTerminal,settledTerminal}))
  }
  for (const prop of ['glow','sun']) {
    if (Math.abs(playingTerminal[prop]-settledTerminal[prop])>.003)
      throw new Error('INTRO_END_LIGHT_JUMP '+prop+': '+JSON.stringify({playingTerminal,settledTerminal}))
  }
  console.log('[visual-qa] INTRO_TERMINAL_CONTINUITY '+JSON.stringify({
    playingTerminal,settledTerminal,playingBytes:playingShot.length,
    settledBytes:settledShot.length
  }))
  
  if (!allReady) throw new Error('Visual QA failed: required props did not mount')
  if (errors.length) throw new Error('Visual QA failed: browser errors: '+errors.slice(0,5).join('; '))

  const encoded=data.toString('base64'),chunk=1700
  for(let i=0;i<encoded.length;i+=chunk){
    console.log('[visual-jpeg] '+String(i/chunk).padStart(3,'0')+':'+encoded.slice(i,i+chunk))
  }
}catch(e){
  console.error('[visual-qa] FAILED '+String(e))
  process.exitCode = 1
}finally{
  if(browser)await browser.close().catch(()=>{})
  server.kill('SIGTERM')
}
