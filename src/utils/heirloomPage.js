import * as THREE from 'three'
import {getPageData} from '../data/albumData.js'

// Large visual change: photo-led art-directed folios to replace the mostly
// vacant original souvenir spreads. Source photographs remain unaltered.
// The 8 uploaded page textures are the only input assets; no new downloads.
export const HEIRLOOM_PASS = typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('visualPass') === 'heirloom'

export const HEIRLOOM_PAGE = Object.freeze({
  width:864,height:1152,
  sourcePhoto:Object.freeze([.118,.116,.766,.441]),
  photoRect:Object.freeze([52,154,760,640]),
  color:'#e7d6b9',ink:'#433025',gold:'#91754d'
})

// Keep the physical album below the heading and above the bottom pager on
// 4:3 / portrait, while giving a bolder hero silhouette to widescreen desktop.
export function heirloomCameraScale(aspect=16/9){
  const a=Number.isFinite(aspect)&&aspect>0?aspect:16/9
  const t=Math.max(0,Math.min(1,(a-1.30)/.45))
  const smooth=t*t*(3-2*t)
  return .74+.36*smooth
}

const textureCache=new WeakMap()
const pad=(value)=>String(value).padStart(2,'0')

export function createHeirloomPage(texture,pageNum){
  if(typeof document==='undefined'||!texture?.image?.width||!texture?.image?.height)
    return texture
  let byNumber=textureCache.get(texture)
  if(!byNumber){byNumber=new Map();textureCache.set(texture,byNumber)}
  if(byNumber.has(pageNum))return byNumber.get(pageNum)
  const page=getPageData(pageNum)
  const {width:w,height:h,sourcePhoto,photoRect}=HEIRLOOM_PAGE
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d',{alpha:false})
  if(!ctx)return texture

  // Paper has warmth and fine grain, not transparent/glass or digital UI.
  const paper=ctx.createLinearGradient(0,0,w,h)
  paper.addColorStop(0,'#f0e4cd')
  paper.addColorStop(.45,HEIRLOOM_PAGE.color)
  paper.addColorStop(1,'#d4bc93')
  ctx.fillStyle=paper
  ctx.fillRect(0,0,w,h)
  ctx.fillStyle='rgba(86,55,28,.055)'
  for(let i=0;i<780;i++){
    const x=(i*149.32+i*i*.13)%w
    const y=(i*263.91+i*i*.21)%h
    ctx.fillRect(x,y,i%7===0?1.8:.8,i%4===0?1.8:.8)
  }
  ctx.strokeStyle='rgba(102,69,38,.24)'
  ctx.lineWidth=2
  ctx.strokeRect(26,26,w-52,h-52)
  ctx.strokeStyle='rgba(155,115,65,.4)'
  ctx.lineWidth=1
  ctx.strokeRect(34,34,w-68,h-68)

  const center=w/2
  ctx.textAlign='center'
  ctx.fillStyle='#69543b'
  ctx.font='500 22px Georgia, serif'
  ctx.fillText('L U M I S L E   /   A R C H I V E',center,105)
  ctx.fillStyle=HEIRLOOM_PAGE.gold
  ctx.fillRect(center-26,118,52,2)
  // Crop only the photograph from the original authored page JPEG.
  // Preserve its aspect using center cover-fit, never stretch pixels.
  const image=texture.image, sw=image.width,sh=image.height
  let [sx,sy,rw,rh]=sourcePhoto
  let cropX=sx*sw,cropY=sy*sh,cropW=rw*sw,cropH=rh*sh
  const [tx,ty,tw,th]=photoRect
  const from=cropW/cropH,to=tw/th
  if(from>to){const next=cropH*to;cropX+=(cropW-next)/2;cropW=next}
  else{const next=cropW/to;cropY+=(cropH-next)/2;cropH=next}
  ctx.shadowColor='rgba(54,28,12,.25)'
  ctx.shadowBlur=20
  ctx.shadowOffsetY=13
  ctx.fillStyle='#f7e8ca'
  ctx.fillRect(tx-8,ty-8,tw+16,th+16)
  ctx.shadowBlur=0;ctx.shadowOffsetY=0
  ctx.drawImage(image,cropX,cropY,cropW,cropH,tx,ty,tw,th)
  ctx.strokeStyle='rgba(72,42,19,.5)'
  ctx.lineWidth=3
  ctx.strokeRect(tx,ty,tw,th)

  // Literal book-printing hierarchy. This is physically mapped onto the same
  // skinned turning sheets; no free-floating UI overlays or alignment drift.
  ctx.fillStyle=HEIRLOOM_PAGE.ink
  const title=page.title||'An Unwritten Memory'
  let fontSize=title.length>27?40:title.length>19?46:55
  ctx.font='italic '+fontSize+'px Georgia, serif'
  ctx.fillText(title,center,878,740)
  ctx.font='500 23px Georgia, serif'
  ctx.fillStyle='#85694b'
  ctx.fillText((page.subtitle||'A MEMORY').toUpperCase(),center,932,740)
  ctx.beginPath()
  ctx.moveTo(220,973);ctx.lineTo(380,973)
  ctx.moveTo(484,973);ctx.lineTo(644,973)
  ctx.strokeStyle='rgba(124,91,50,.68)'
  ctx.lineWidth=2;ctx.stroke()
  ctx.fillStyle='#947850'
  ctx.font='27px Georgia, serif'
  ctx.fillText('✦',center,980)

  ctx.font='italic 21px Georgia, serif'
  ctx.fillStyle='#746049'
  ctx.fillText(page.location||'An Heirloom Album',center,1032,735)
  ctx.font='19px Georgia, serif'
  ctx.fillText(pad(pageNum)+'     —     A PRIVATE COLLECTION',center,1092)

  const out=new THREE.CanvasTexture(canvas)
  out.name='HeirloomFolio_'+pad(pageNum)
  out.colorSpace=THREE.SRGBColorSpace
  out.generateMipmaps=true
  out.minFilter=THREE.LinearMipmapLinearFilter
  out.magFilter=THREE.LinearFilter
  out.anisotropy=8
  byNumber.set(pageNum,out)
  return out
}
