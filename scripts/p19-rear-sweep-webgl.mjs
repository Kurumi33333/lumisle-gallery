import fs from 'node:fs/promises'
import {spawn} from 'node:child_process'
import {setTimeout as sleep} from 'node:timers/promises'
import {chromium} from 'playwright'

// Actual WebGL, frozen camera. The scene is never reconstructed and no
// positional tweak can silently alter the photo-page or hinge rig.
const out='dist/p19-sweep'
await fs.mkdir(out,{recursive:true})
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173'],{stdio:'ignore'})
let browser
const report={pose:null,baseline:null,variants:{},errors:[]}
const variants=[
  ['baseline',null],
  ['rear-shell-length-99',{node:'P8BackLeatherShell',property:'scaleZ',value:.99}],
  ['rear-shell-length-98',{node:'P8BackLeatherShell',property:'scaleZ',value:.98}],
  ['rear-shell-length-96',{node:'P8BackLeatherShell',property:'scaleZ',value:.96}],
  ['rear-shell-length-94',{node:'P8BackLeatherShell',property:'scaleZ',value:.94}],
  ['rear-shell-z-plus-4mm',{node:'P8BackLeatherShell',property:'offsetZ',value:.004}],
  ['rear-shell-z-minus-4mm',{node:'P8BackLeatherShell',property:'offsetZ',value:-.004}],
  ['rear-shell-y-plus-1mm',{node:'P8BackLeatherShell',property:'offsetY',value:.001}],
  ['rear-shell-y-minus-1mm',{node:'P8BackLeatherShell',property:'offsetY',value:-.001}],
  ['rear-shell-edge-bronze',{node:'P8BackLeatherShell',property:'edgeColor',value:'#c1a578'}],
  ['rear-shell-face-light',{node:'P8BackLeatherShell',property:'faceColor',value:'#bf9971'}],
  ['paper-cut-length-120',{node:'P12PhysicalGildedPageCut',property:'scaleZ',value:1.20}],
  ['paper-cut-length-124',{node:'P12PhysicalGildedPageCut',property:'scaleZ',value:1.24}],
  ['paper-cut-forward-6mm',{node:'P12PhysicalGildedPageCut',property:'offsetZ',value:.006}],
  ['paper-cut-backward-6mm',{node:'P12PhysicalGildedPageCut',property:'offsetZ',value:-.006}],
]
try {
  let ready=false
  for(let i=0;i<100;i++){
    try{if((await fetch('http://127.0.0.1:4173')).ok){ready=true;break}}catch{}
    await sleep(250)
  }
  if(!ready)throw Error('Vite preview failed to start')
  browser=await chromium.launch({headless:true,args:[
    '--no-sandbox','--enable-webgl','--enable-unsafe-swiftshader',
    '--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage'
  ]})
  const page=await browser.newPage({viewport:{width:1100,height:790},deviceScaleFactor:1})
  page.on('pageerror',e=>report.errors.push(String(e)))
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
  report.pose=await page.evaluate(()=>window.__CLOSED_SHELL_ALIGNMENT__)
  if(Math.abs(report.pose.rightWingX+.01008)>0.000001)throw Error('Closed hinge registration changed')

  const clip={x:425,y:458,width:465,height:210}
  const compare=async(original,candidate)=>page.evaluate(async({original,candidate})=>{
    const load=async base64=>{
      const im=new Image()
      im.src='data:image/jpeg;base64,'+base64
      await im.decode()
      const cv=document.createElement('canvas')
      cv.width=im.naturalWidth;cv.height=im.naturalHeight
      const ctx=cv.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(im,0,0)
      return {d:ctx.getImageData(0,0,cv.width,cv.height).data,w:cv.width,h:cv.height}
    }
    const a=await load(original),b=await load(candidate)
    if(a.w!==b.w||a.h!==b.h)throw Error('Screenshot size mismatch')
    const regions={rimBand:[65,410,118,148],nearBook:[65,410,35,165],whole:[0,a.w,0,a.h]}
    return Object.fromEntries(Object.entries(regions).map(([region,[x0,x1,y0,y1]])=>{
      let sample=0,darkBefore=0,darkAfter=0,changed=0,delta=0
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const i=(y*a.w+x)*4
        const la=.2126*a.d[i]+.7152*a.d[i+1]+.0722*a.d[i+2]
        const lb=.2126*b.d[i]+.7152*b.d[i+1]+.0722*b.d[i+2]
        darkBefore+=la<48?1:0
        darkAfter+=lb<48?1:0
        if(Math.abs(la-lb)>15)changed++
        delta+=Math.abs(la-lb)
        sample++
      }
      return [region,{darkBefore:+(darkBefore/sample).toFixed(4),
        darkAfter:+(darkAfter/sample).toFixed(4),
        changed:+(changed/sample).toFixed(4),meanDelta:+(delta/sample).toFixed(2)}]
    }))
  },{original,candidate})

  let baseline64=null
  for(const [name,change] of variants){
    if(change)await page.evaluate(({node,property,value})=>{
      const m=window.__SCENE__?.getObjectByName(node)
      if(!m?.isMesh)throw Error('Missing physical candidate mesh '+node)
      if(m.userData.p19Old)throw Error('Unrestored P19 variant')
      m.userData.p19Old={position:m.position.clone(),scale:m.scale.clone(),material:m.material}
      if(property==='scaleZ')m.scale.z=value
      else if(property==='offsetZ')m.position.z+=value
      else if(property==='offsetY')m.position.y+=value
      else if(property==='edgeColor'||property==='faceColor'){
        if(!Array.isArray(m.material)||m.material.length<2)
          throw Error('Expected physical board material groups')
        const i=property==='edgeColor'?1:0
        const materials=m.material.slice()
        materials[i]=materials[i].clone()
        materials[i].color.set(value)
        m.material=materials
        m.userData.p19NewMaterial=materials[i]
      }else throw Error('Unknown isolated treatment '+property)
    },change)
    await page.waitForTimeout(300)
    const shot=await page.screenshot({path:out+'/'+name+'.jpg',
      type:'jpeg',quality:88,clip,timeout:85000})
    if(shot.length<3500)throw Error('WebGL screenshot missing '+name)
    const b64=shot.toString('base64')
    if(!baseline64){
      baseline64=b64
      await page.screenshot({path:out+'/full-legacy.jpg',
        type:'jpeg',quality:85,timeout:85000})
    }
    if(['rear-shell-length-99','rear-shell-length-96','rear-shell-face-light','paper-cut-length-124'].includes(name)){
      await page.screenshot({path:out+'/full-'+name+'.jpg',
        type:'jpeg',quality:85,timeout:85000})
    }
    report.variants[name]={change,pixels:await compare(baseline64,b64),bytes:shot.length}
    console.log('P19_VARIANT',name,JSON.stringify(report.variants[name].pixels.rimBand))
    if(change)await page.evaluate(({node})=>{
      const mesh=window.__SCENE__.getObjectByName(node)
      const old=mesh.userData.p19Old
      if(!old)throw Error('Missing P19 transform backup for '+node)
      mesh.position.copy(old.position)
      mesh.scale.copy(old.scale)
      mesh.material=old.material
      if(mesh.userData.p19NewMaterial)mesh.userData.p19NewMaterial.dispose()
      delete mesh.userData.p19NewMaterial
      delete mesh.userData.p19Old
    },change)
  }
  report.ranking=Object.entries(report.variants).filter(([id])=>id!=='baseline')
    .map(([name,v])=>({name,...v.pixels.rimBand}))
    .sort((a,b)=>a.darkAfter-b.darkAfter)
  await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2))
  const cards=variants.map(([name])=>'<figure><img src="'+name+
    '.jpg" alt="'+name+'"><figcaption>'+name+'</figcaption></figure>').join('')
  await fs.writeFile(out+'/index.html','<!doctype html><html lang="zh"><meta charset="utf-8"><title>P19 geometry sweep</title>'+
    '<style>body{background:#171310;color:#eee2ce;font:14px system-ui;padding:24px}main{max-width:1500px;margin:auto}section{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}figure{margin:0}img{width:100%;border-radius:8px}figcaption{padding:10px}a{color:#d9bc82}@media(max-width:800px){section{grid-template-columns:1fr}}</style>'+
    '<main><h1>P19 | 后书壳端口物理扫参</h1><p>真实 WebGL、同一冻结姿势与相机。只改后书壳或真实书页块一个可逆参数；不修改中央浮雕、动画骨骼与源模型。暗部排名见 <a href="report.json">report.json</a>。</p><section>'+cards+'</section></main>')
  if(report.errors.length)throw Error('Browser errors: '+report.errors.join(';'))
  console.log('P19_REAL_WEBGL_GEOMETRY_SWEEP_COMPLETE',variants.length)
}catch(e){
  console.error('P19_FAILURE',e)
  await fs.writeFile(out+'/failure.txt',String(e))
  process.exitCode=1
}finally{
  if(browser)await browser.close()
  server.kill('SIGTERM')
}
