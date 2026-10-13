import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'

const out='dist/p15-registered'
await fs.mkdir(out,{recursive:true})
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{
  stdio:['ignore','pipe','pipe'],
})
let browser
const report={cases:{},diagnostics:{},variant:'registered',comparison:{}}
try {
  let ready=false
  for(let i=0;i<90;i++){
    try{if((await fetch('http://127.0.0.1:4173')).ok){ready=true;break}}catch{}
    await sleep(260)
  }
  if(!ready)throw Error('Vite preview did not start')
  browser=await chromium.launch({headless:true,args:[
    '--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader',
    '--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'
  ]})
  const page=await browser.newPage({viewport:{width:1100,height:790},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto('http://127.0.0.1:4173/?look=hero&lightPass=p1&cameraPass=front&visualPass=heirloom&codec=meshopt&qa=1&props=off&fps=24&dpr=1&casePass=exterior&finishPass=atelier&edgePass=folio&shellPass=registered',
    {waitUntil:'domcontentloaded',timeout:65000})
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
  await page.waitForTimeout(850)
  const groups=[
    'FrontCoverSculpt','BackCoverSculpt',
    'P8FrontVisibleRebuiltExterior','P8BackVisibleRebuiltExterior',
    'P9ClosedSpinePhysicalReplacement','P12PhysicalGildedPageCut',
    'LeftPageBlock','RightPageBlock'
  ]
  report.diagnostics=await page.evaluate(names=>{
    const scene=window.__SCENE__
    const result={closed:window.__CLOSED_SHELL_ALIGNMENT__,groups:{}}
    for(const name of names){
      const o=scene?.getObjectByName(name)
      if(!o){result.groups[name]=null;continue}
      let meshes=0,vertices=0
      o.traverse(n=>{if(n.isMesh){meshes++;vertices+=(n.geometry?.attributes?.position?.count||0)}})
      result.groups[name]={visible:o.visible,meshes,vertices,
        position:o.position.toArray().map(x=>+x.toFixed(5))}
    }
    return result
  },groups)
  report.diagnostics.shell=await page.evaluate(()=>{
    const scene=window.__SCENE__
    return ['P8FrontLeatherShell','P8BackLeatherShell'].map(name=>{
      const node=scene.getObjectByName(name)
      node.geometry.computeBoundingBox()
      const box=node.geometry.boundingBox
      return {name,localY:+node.position.y.toFixed(6),
        geometryY:[+box.min.y.toFixed(6),+box.max.y.toFixed(6)],
        worldWing:name.includes('Front')?'left':'right'}
    })
  })
  for(const shell of report.diagnostics.shell){
    if(Math.abs(shell.localY+0.0085)>0.0001 ||
      Math.abs(shell.geometryY[1]-shell.geometryY[0]-.006)>0.0001)
      throw Error('P15 shell has incorrect physical seat '+JSON.stringify(shell))
  }
  await page.screenshot({path:out+'/registered-closed.jpg',type:'jpeg',quality:88,timeout:85000})
  if(report.diagnostics.closed?.rightWingX!==-.01008)
    throw Error('The frozen closed cover did not reach the measured hinge registration')
  for(const [name,o] of Object.entries(report.diagnostics.groups)){
    if(!o)throw Error('Expected testable physical part missing '+name)
  }
  const cases=[
    ['baseline',[]],
    ['without-front-sculpt',['FrontCoverSculpt']],
    ['without-front-new-shell',['P8FrontVisibleRebuiltExterior']],
    ['without-back-sculpt',['BackCoverSculpt']],
    ['without-back-new-shell',['P8BackVisibleRebuiltExterior']],
    ['without-spine',['P9ClosedSpinePhysicalReplacement']],
    ['without-gilded-pages',['P12PhysicalGildedPageCut']],
    ['without-front-both',['FrontCoverSculpt','P8FrontVisibleRebuiltExterior']],
    ['without-back-both',['BackCoverSculpt','P8BackVisibleRebuiltExterior']],
  ]
  // Quantify each isolated rendering instead of requiring a human to guess
  // whether removing a part actually affects the dark terminal band.
  const compareCrops=async(base64,candidate64)=>page.evaluate(async({base64,candidate64})=>{
    const load=async(b64)=>{
      const image=new Image()
      image.src='data:image/jpeg;base64,'+b64
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=image.naturalWidth;canvas.height=image.naturalHeight
      const context=canvas.getContext('2d',{willReadFrequently:true})
      context.drawImage(image,0,0)
      return {data:context.getImageData(0,0,canvas.width,canvas.height).data,
        width:canvas.width,height:canvas.height}
    }
    const a=await load(base64),b=await load(candidate64)
    if(a.width!==b.width||a.height!==b.height)throw Error('Mismatched screenshot dimensions')
    const regions={whole:[0,1],upper:[0,.33],middle:[.33,.66],lower:[.66,1]}
    return Object.fromEntries(Object.entries(regions).map(([name,[start,end]])=>{
      let sampled=0,changed=0,absoluteDelta=0,darkBefore=0,darkAfter=0
      for(let y=Math.floor(a.height*start);y<Math.ceil(a.height*end);y++){
        for(let x=0;x<a.width;x++){
          const i=(y*a.width+x)*4
          const before=.2126*a.data[i]+.7152*a.data[i+1]+.0722*a.data[i+2]
          const after=.2126*b.data[i]+.7152*b.data[i+1]+.0722*b.data[i+2]
          const difference=Math.abs(after-before)
          if(difference>15)changed++
          if(before<48)darkBefore++
          if(after<48)darkAfter++
          absoluteDelta+=difference
          sampled++
        }
      }
      return [name,{changedFraction:+(changed/sampled).toFixed(4),
        meanLumaDelta:+(absoluteDelta/sampled).toFixed(2),
        darkBeforeFraction:+(darkBefore/sampled).toFixed(4),
        darkAfterFraction:+(darkAfter/sampled).toFixed(4)}]
    }))
  },{base64,candidate64})
  let baselineCropBase64=null
  for(const [id,names] of cases){
    await page.evaluate(names=>{
      const scene=window.__SCENE__
      for(const name of names){
        const node=scene.getObjectByName(name)
        node.traverse(child=>{if(child.isMesh)child.layers.disable(0)})
      }
    },names)
    await page.waitForTimeout(320)
    const clip={x:425,y:458,width:465,height:210}
    const png=await page.screenshot({path:out+'/'+id+'.jpg',type:'jpeg',quality:88,clip,timeout:85000})
    if(png.length<3500)throw Error('Missing actual WebGL bottom-edge screenshot for '+id)
    const crop64=png.toString('base64')
    if(id==='baseline')baselineCropBase64=crop64
    const pixels=await compareCrops(baselineCropBase64,crop64)
    report.cases[id]={hidden:names,bytes:png.length,pixels}
    console.log('P15_ISOLATED_BOTTOM_EDGE',id,JSON.stringify(report.cases[id]))
    await page.evaluate(names=>{
      const scene=window.__SCENE__
      for(const name of names){
        const node=scene.getObjectByName(name)
        node.traverse(child=>{if(child.isMesh)child.layers.enable(0)})
      }
    },names)
  }
  // Capture same frozen pose with the P15 geometry opened.
  await page.evaluate(()=>{
    window.__TEST_STAGE__.intro.coverOpenRef.current.val=1
    window.__TEST_STAGE__.intro.flipCascadeRef.current.val=3
    window.__TEST_STAGE__.intro.displayedCascadeRef.current.val=3
  })
  await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===1,
    null,{timeout:60000,polling:500})
  await page.waitForTimeout(750)
  await page.screenshot({path:out+'/registered-open.jpg',type:'jpeg',quality:88,timeout:85000})

  // Re-load the exact same compiled app, camera and pose WITHOUT the new
  // shell pass. This supplies a real WebGL A/B; source GLBs are unchanged.
  await page.goto('http://127.0.0.1:4173/?look=hero&lightPass=p1&cameraPass=front&visualPass=heirloom&codec=meshopt&qa=1&props=off&fps=24&dpr=1&casePass=exterior&finishPass=atelier&edgePass=folio&shellPass=legacy',
    {waitUntil:'domcontentloaded',timeout:65000})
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
  await page.waitForTimeout(850)
  await page.screenshot({path:out+'/legacy-closed.jpg',type:'jpeg',quality:88,timeout:85000})
  const legacyCrop=await page.screenshot({path:out+'/legacy-bottom.jpg',
    clip:{x:425,y:458,width:465,height:210},type:'jpeg',quality:88,timeout:85000})
  report.comparison=await compareCrops(legacyCrop.toString('base64'),baselineCropBase64)
  console.log('P15_LEGACY_REGISTERED_PIXEL_COMPARE',JSON.stringify(report.comparison))
  await page.evaluate(()=>{
    window.__TEST_STAGE__.intro.coverOpenRef.current.val=1
    window.__TEST_STAGE__.intro.flipCascadeRef.current.val=3
    window.__TEST_STAGE__.intro.displayedCascadeRef.current.val=3
  })
  await page.waitForFunction(()=>window.__CLOSED_SHELL_ALIGNMENT__?.coverEase===1,
    null,{timeout:60000,polling:500})
  await page.waitForTimeout(750)
  await page.screenshot({path:out+'/legacy-open.jpg',type:'jpeg',quality:88,timeout:85000})

  // Ranking is evidence, not an automatic approval of aesthetics.
  report.ranking=Object.entries(report.cases).filter(([name])=>name!=='baseline')
    .sort((a,b)=>b[1].pixels.whole.changedFraction-a[1].pixels.whole.changedFraction)
    .map(([name,v])=>({name,changedFraction:v.pixels.whole.changedFraction,
      lowerDarkBefore:v.pixels.lower.darkBeforeFraction,
      lowerDarkAfter:v.pixels.lower.darkAfterFraction}))
  report.errors=errors
  await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2))
  const abCards=['legacy-closed','registered-closed','legacy-open','registered-open']
    .map(n=>'<figure><img src="'+n+'.jpg" alt="'+n+'"><figcaption>'+n+'</figcaption></figure>')
    .join('')
  const cards=cases.map(([name,names])=>
    '<figure><img src="'+name+'.jpg" alt="'+name+'"><figcaption>'+name+
    ' · hidden: '+(names.join(', ')||'none')+'</figcaption></figure>'
  ).join('')
  const html='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>P14 Physical edge isolation</title>'+
    '<style>body{margin:0;background:#191512;color:#eee0c9;font:14px system-ui;padding:20px}main{max-width:1500px;margin:auto}h1{font:36px Georgia,serif}p{line-height:1.7}section{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}figure{margin:0}img{width:100%;border-radius:8px}figcaption{padding:10px;color:#ccbd9f}@media(max-width:850px){section{grid-template-columns:1fr}}</style>'+
    '<main><h1>P15 | 书壳减薄 + 金属包边几何对位</h1><p>上方四图对比完全相同机位的旧书壳与注册的 6mm 新书壳，分别闭合和展开；下方九图是 P15 实体分层隔离。</p><p><a href="report.json">逐像素对比和真实网格状态报告</a></p><section>'+abCards+'</section><h2>分层隔离</h2><section>'+
    cards+'</section></main>'
  await fs.writeFile(out+'/index.html',html)
  if(errors.length)throw Error('WebGL JS error '+errors.join('; '))
  console.log('P15_REAL_GEOMETRY_ISOLATION_COMPLETE',Object.keys(report.cases).length)
  await page.close()
} catch(e) {
  console.error('P15_EDGE_ISOLATION_FAILURE',e)
  await fs.writeFile(out+'/failure.txt',String(e))
  process.exitCode=1
}finally{
  if(browser)await browser.close()
  server.kill('SIGTERM')
}
