import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'

const out='dist/p18-hardware'
await fs.mkdir(out,{recursive:true})
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{
  stdio:['ignore','pipe','pipe'],
})
let browser
const report={cases:{},diagnostics:{}}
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
  await page.goto('http://127.0.0.1:4173/?look=hero&lightPass=p1&cameraPass=front&visualPass=heirloom&codec=meshopt&qa=1&props=off&fps=24&dpr=1&casePass=exterior&finishPass=atelier&edgePass=folio',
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
  if(report.diagnostics.closed?.rightWingX!==-.01008)
    throw Error('The frozen closed cover did not reach the measured hinge registration')
  for(const [name,o] of Object.entries(report.diagnostics.groups)){
    if(!o)throw Error('Expected testable physical part missing '+name)
  }
  const cases=[
    ['baseline',[]],
    ['without-back-guards',['P8BackBronzeGuard_0','P8BackBronzeGuard_1','P8BackBronzeGuard_2','P8BackBronzeGuard_3']],
    ['without-back-inner-border',['P8BackFineInnerBorder']],
    ['without-back-endgrain',['P8BackVisibleRebuiltExterior::P9RealGildedEndgrainLine']],
    ['without-back-corner-engraving',['P8BackVisibleRebuiltExterior::P9RaisedGoldCornerEngraving']],
    ['without-back-rivets',['P8BackVisibleRebuiltExterior::P8BronzeRivet']],
    ['without-back-ferrules',['P10BackCoherentGoldFiligree::P11SolidGiltEndgrainFerrule']],
    ['without-back-gold-rail',['P8BackRaisedBrassRail']],
    ['without-back-filigree',['P10BackCoherentGoldFiligree']],
    ['without-back-shell-shadow',['P8BackLeatherShell:shadow']],
    ['without-back-group-shadow',['P8BackVisibleRebuiltExterior:shadow']],
    ['without-back-hardware-combined',['P8BackBronzeGuard_0','P8BackBronzeGuard_1','P8BackBronzeGuard_2','P8BackBronzeGuard_3',
      'P8BackVisibleRebuiltExterior::P9RealGildedEndgrainLine','P8BackVisibleRebuiltExterior::P9RaisedGoldCornerEngraving',
      'P8BackVisibleRebuiltExterior::P8BronzeRivet','P10BackCoherentGoldFiligree::P11SolidGiltEndgrainFerrule']],
    ['without-back-entire',['P8BackVisibleRebuiltExterior']],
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
    const regions={whole:[0,1],upper:[0,.33],middle:[.33,.66],lower:[.66,1],rimBand:[118/210,148/210]}
    return Object.fromEntries(Object.entries(regions).map(([name,[start,end]])=>{
      let sampled=0,changed=0,absoluteDelta=0,darkBefore=0,darkAfter=0
      for(let y=Math.floor(a.height*start);y<Math.ceil(a.height*end);y++){
        for(let x=(name==='rimBand'?65:0);x<(name==='rimBand'?410:a.width);x++){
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
      for(const id of names){
        if(id.includes('::')){
          const [rootName,meshName]=id.split('::')
          const root=scene.getObjectByName(rootName)
          if(!root)throw Error('P18 missing scoped root '+rootName)
          let count=0
          root.traverse(child=>{
            if(child.isMesh&&child.name===meshName){child.layers.disable(0);count++}
          })
          if(!count)throw Error('P18 missing scoped mesh '+id)
          continue
        }
        const [name,part]=id.split(':')
        const node=scene.getObjectByName(name)
        if(!node)throw Error('P18 missing mesh '+name)
        if(part==='shadow'){
          node.traverse(child=>{
            if(child.isMesh){
              child.userData.p18OldShadow=child.castShadow
              child.castShadow=false
            }
          })
        }else if(part){
          throw Error('P18 unsupported selector '+id)
        }else{
          node.traverse(child=>{if(child.isMesh)child.layers.disable(0)})
        }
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
    console.log('P18_ISOLATED_BOTTOM_EDGE',id,JSON.stringify(report.cases[id]))
    await page.evaluate(names=>{
      const scene=window.__SCENE__
      for(const id of names){
        if(id.includes('::')){
          const [rootName,meshName]=id.split('::')
          scene.getObjectByName(rootName).traverse(child=>{
            if(child.isMesh&&child.name===meshName)child.layers.enable(0)
          })
          continue
        }
        const [name,part]=id.split(':')
        const node=scene.getObjectByName(name)
        if(part==='shadow'){
          node.traverse(child=>{
            if(child.isMesh){
              child.castShadow=child.userData.p18OldShadow
              delete child.userData.p18OldShadow
            }
          })
        }else{
          node.traverse(child=>{if(child.isMesh)child.layers.enable(0)})
        }
      }
    },names)
  }
  // Ranking is evidence, not an automatic approval of aesthetics.
  report.ranking=Object.entries(report.cases).filter(([name])=>name!=='baseline')
    .sort((a,b)=>a[1].pixels.rimBand.darkAfterFraction-b[1].pixels.rimBand.darkAfterFraction)
    .map(([name,v])=>({name,changedFraction:v.pixels.whole.changedFraction,
      rimDarkBefore:v.pixels.rimBand.darkBeforeFraction,
      rimDarkAfter:v.pixels.rimBand.darkAfterFraction}))
  report.errors=errors
  await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2))
  const cards=cases.map(([name,names])=>
    '<figure><img src="'+name+'.jpg" alt="'+name+'"><figcaption>'+name+
    ' · hidden: '+(names.join(', ')||'none')+'</figcaption></figure>'
  ).join('')
  const html='<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>P14 Physical edge isolation</title>'+
    '<style>body{margin:0;background:#191512;color:#eee0c9;font:14px system-ui;padding:20px}main{max-width:1500px;margin:auto}h1{font:36px Georgia,serif}p{line-height:1.7}section{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}figure{margin:0}img{width:100%;border-radius:8px}figcaption{padding:10px;color:#ccbd9f}@media(max-width:850px){section{grid-template-columns:1fr}}</style>'+
    '<main><h1>P18 | 后封面五金与阴影拆解</h1><p>固定真实 WebGL 相机和闭合姿势，只隔离后封面的真实金属护角、边框、端帽、铆钉和投影。报告中的 rimBand 是截图 x=65..410、y=118..148 的黑边本体区域。</p><p><a href="report.json">网格状态及逐像素差异报告（按变化量排序）</a></p><section>'+
    cards+'</section></main>'
  await fs.writeFile(out+'/index.html',html)
  if(errors.length)throw Error('WebGL JS error '+errors.join('; '))
  console.log('P18_REAL_GEOMETRY_ISOLATION_COMPLETE',Object.keys(report.cases).length)
  await page.close()
} catch(e) {
  console.error('P18_EDGE_ISOLATION_FAILURE',e)
  await fs.writeFile(out+'/failure.txt',String(e))
  process.exitCode=1
}finally{
  if(browser)await browser.close()
  server.kill('SIGTERM')
}
