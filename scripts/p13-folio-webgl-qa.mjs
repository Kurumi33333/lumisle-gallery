import fs from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright'

const out='dist/p13-review'
await fs.mkdir(out,{recursive:true})
const proc=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{stdio:['ignore','pipe','pipe']})
let errlog=''
proc.stderr.on('data',buf=>{errlog+=String(buf)})
let browser
const report={}
const diag=() => {
  const scene=window.__SCENE__
  const mesh=(name)=>{
    const m=scene?.getObjectByName(name)
    if(!m?.isMesh)return null
    const box=m.geometry.boundingBox||(m.geometry.computeBoundingBox(),m.geometry.boundingBox)
    return {
      size:[box.max.x-box.min.x,box.max.y-box.min.y,box.max.z-box.min.z].map(n=>+n.toFixed(5)),
      vertices:m.geometry.getAttribute('position')?.count,
      faces:m.geometry.index?.count/3||m.geometry.getAttribute('position')?.count/3,
      visible:m.visible,
    }
  }
  const count=(name)=>{let n=0;scene?.traverse(o=>{if(o.name===name)n++});return n}
  return {
    sideVines:count('P10ContinuousSideRail'),
    sideBranches:count('P10RaisedGoldBranch'),
    sideRosettes:count('P10ReliefRosette'),
    sideLeaves:count('P10CastMetalLeaf'),
    physicalEngravings:count('P9RaisedGoldCornerEngraving'),
    gildedEndgrain:count('P9RealGildedEndgrainLine'),
    atelierEndgrain:count('P11SolidGiltEndgrainFerrule'),
    closedPaperCut:((mesh)=>{
      return mesh?{
        visible:mesh.visible,
        position:mesh.position.toArray().map(v=>+v.toFixed(5)),
        scale:mesh.scale.toArray().map(v=>+v.toFixed(5)),
      }:null
    })(scene?.getObjectByName('P12PhysicalGildedPageCut')),
    newSpine:mesh('P9LeatherSpineBody'),
    newSpineFerrules:[0,1,2,3].map(i=>mesh('P9BronzeSpineFerrule_'+i)),
    realClosedSpine:!!scene?.getObjectByName('ClosedSpine'),
    shell:mesh('P8FrontLeatherShell'),
    backShell:mesh('P8BackLeatherShell'),
    frontGuards:[0,1,2,3].map(i=>mesh('P8FrontBronzeGuard_'+i)),
    backGuards:[0,1,2,3].map(i=>mesh('P8BackBronzeGuard_'+i)),
    outer:mesh('P8FrontRaisedBrassRail'),
    centralFront:!!scene?.getObjectByName('FrontCoverSculpt'),
    centralBack:!!scene?.getObjectByName('BackCoverSculpt'),
    pageRig:!!scene?.getObjectByName('LeftPageBlock')&&!!scene?.getObjectByName('RightPageBlock'),
    spine:window.__P6_SPINE_TRIM__||null,
    frontCarve:window.__P8_FRONT_CARVE__||null,
    backCarve:window.__P8_BACK_CARVE__||null,
    camera:window.__LUMISLE_HERO_FRAMING__||null,
    bookReady:window.__LUMISLE_LOAD_STATE__?.bookReady,
    closed:window.__CLOSED_SHELL_ALIGNMENT__||null
  }
}

try {
  let served=false
  for(let i=0;i<100;i++){
    try{if((await fetch('http://127.0.0.1:4173/')).ok){served=true;break}}catch{}
    await sleep(250)
  }
  if(!served)throw Error('Vite preview failed: '+errlog)
  browser=await chromium.launch({headless:true,args:[
    '--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader',
    '--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'
  ]})
  for(const [name,enabled] of [['baseline',false],['exterior',true]]){
    const page=await browser.newPage({viewport:{width:1100,height:790},deviceScaleFactor:1})
    const pageErrors=[]
    page.on('pageerror',e=>pageErrors.push(String(e)))
    const q='/?look=hero&lightPass=p1&cameraPass=front&visualPass=heirloom&codec=meshopt&qa=1&props=off&fps=24&dpr=1&casePass=exterior&finishPass=atelier&edgePass='+(enabled?'folio':'gilt')
    await page.goto('http://127.0.0.1:4173'+q,{waitUntil:'domcontentloaded',timeout:65000})
    await page.waitForFunction(()=>window.__LUMISLE_LOAD_STATE__?.bookReady &&
      window.__TEST_STAGE__?.getIntroState?.()==='completed',null,{timeout:180000,polling:700})
    await page.waitForTimeout(900)
    const open=await page.evaluate(diag)
    if(!open.centralFront||!open.centralBack||!open.pageRig||!open.realClosedSpine)
      throw Error('Lost original center medallion, page rig or closed spine')
    if(!open.shell||!open.backShell||open.frontGuards.some(x=>!x)||open.backGuards.some(x=>!x))
      throw Error('P9 exterior metal guards no longer exist')
    if(!open.newSpine||open.newSpineFerrules.some(x=>!x)||open.spine)
      throw Error('P9 solid elliptical spine replaced unexpectedly')
    if(open.physicalEngravings!==16||open.gildedEndgrain!==4)
      throw Error('P9 physical corner relief or gilt edge missing')
    if(!(open.frontCarve?.removed>150000&&open.backCarve?.removed>150000))
      throw Error('P12 failed to preserve physical P11 long-edge replacement')
    if(open.sideVines!==8||open.sideBranches!==20||
       open.sideRosettes!==12||open.sideLeaves!==40||open.atelierEndgrain!==4)
      throw Error('P11 artisan metalwork or gold terminal ferrules regressed: '+JSON.stringify(open))
    if(!open.closedPaperCut||open.closedPaperCut.visible)
      throw Error('Both P12 and P13 must mount hidden-when-open folio geometry')
    const expectedZ=enabled?1.15:1
    if(Math.abs(open.closedPaperCut.scale[2]-expectedZ)>.0001||
       Math.abs(open.closedPaperCut.scale[1]-.0134)>.0001)
      throw Error('P13 closed folio geometry scale does not match measured overhang')
    const openShot=await page.screenshot({path:out+'/'+name+'-open.jpg',type:'jpeg',quality:88,timeout:100000})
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
    await page.waitForTimeout(700)
    const closed=await page.evaluate(diag)
    if(closed.closed?.rightWingX!==-.01008||!closed.centralFront||!closed.centralBack)throw Error('Original cover hinge registration changed: '+JSON.stringify(closed))
    if(!closed.closedPaperCut?.visible || Math.abs(closed.closedPaperCut.scale[2]-(enabled?1.15:1))>.0001)
      throw Error('P13 closed folio not correctly bound to physical state: '+JSON.stringify(closed))
    const closeShot=await page.screenshot({path:out+'/'+name+'-closed.jpg',type:'jpeg',quality:88,timeout:100000})
    if(openShot.length<18000||closeShot.length<18000)throw Error('Blank or missing WebGL frame '+name)
    if(pageErrors.length)throw Error('Browser errors '+name+': '+pageErrors.join('; '))
    report[name]={open,closed,openBytes:openShot.length,closedBytes:closeShot.length,errors:pageErrors}
    console.log('P13_WEBGL_SHOT',name,JSON.stringify(report[name]))
    await page.close()
  }
  await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2))
  const cards=(state)=>['baseline','exterior'].map(name=>`<figure><img src="${name}-${state}.jpg" alt="${name} ${state}"/><figcaption>${name==='baseline'?'P12 · 纸页隐藏在封板内':'P13 · 真实闭合书口比例'}</figcaption></figure>`).join('')
  const html=`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>P13 Real Folio Overhang / WebGL</title><style>body{margin:0;background:#171512;color:#e9dfcf;padding:26px;font:15px system-ui}main{max-width:1320px;margin:auto}h1{font:500 42px Georgia,serif}p{line-height:1.7;color:#b9b1a4}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;margin:24px 0 44px}figure{margin:0}img{width:100%;border-radius:8px}figcaption{padding:11px 0}a{color:#f0d09e}@media(max-width:700px){section{grid-template-columns:1fr}}</style><main><p>REAL WEBGL / IDENTICAL 1100×790 CAMERA / STABLE BOOK POSE</p><h1>闭合书壳与纸页比例 · P13</h1><p>相同书脊、镜头、书页和中央星盘。同机位比较 P12 缩进 31mm 的隐蔽纸页截面与 P13 缩进 9.5mm 的可见镀金截面；相机、封面纹饰与动画完全相同。</p><p><a href="/?look=hero&lightPass=p1&cameraPass=front&visualPass=heirloom&casePass=exterior&finishPass=atelier&edgePass=gilt">P12 基线</a> · <a href="/?look=hero&lightPass=p1&cameraPass=front&visualPass=heirloom&casePass=exterior&finishPass=atelier&edgePass=folio">P13 正确书口</a> · <a href="report.json">验收数据</a></p><h2>01 · 完全闭合</h2><section>${cards('closed')}</section><h2>02 · 完全展开</h2><section>${cards('open')}</section></main>`
  await fs.writeFile(out+'/index.html',html)
  console.log('P13_VISUAL_QA_DONE',JSON.stringify({baseline:report.baseline.openBytes,physical:report.exterior.openBytes,boards:report.exterior.open.shell?.size}))
}catch(e){
  console.error('P13_VISUAL_QA_FAILURE',e)
  await fs.writeFile(out+'/failure.txt',String(e)+'\n'+errlog)
  process.exitCode=1
}finally{
  if(browser)await browser.close()
  proc.kill('SIGTERM')
}
