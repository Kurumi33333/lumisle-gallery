import * as THREE from 'three'

// Layout-only first-spread reframing. Source photos and captions are already
// embedded in the authored JPGs. This crops just the photo panel and separate
// caption panel; DO NOT zoom the full raster (it would cut off the typography).
// Use ?album=original to compare against the original 2026 album authoring.
const cache=new WeakMap()
export function reframeFirstSpread(texture) {
  if(typeof document === 'undefined' ||
    new URLSearchParams(window.location.search).get('album')==='original')return texture
  if(!texture?.image?.width||!texture?.image?.height)return texture
  if(cache.has(texture))return cache.get(texture)
  const img=texture.image
  const width=Math.min(img.width,1600)
  const height=Math.round(width*img.height/img.width)
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const context=canvas.getContext('2d',{willReadFrequently:true})
  // Preserve the untouched lower half of the page, complete with original
  // paper grain and its authoring. Erase only the old photo+caption imprint.
  context.drawImage(img,0,0,width,height)
  const sample=context.getImageData(Math.max(0,Math.round(width*.02)),Math.round(height*.81),1,1).data
  context.fillStyle='rgb('+sample[0]+','+sample[1]+','+sample[2]+')'
  context.fillRect(0,Math.round(height*.09),width,Math.round(height*.57))
  const rect=(x,y,w,h)=>[Math.round(x*img.width),Math.round(y*img.height),
    Math.round(w*img.width),Math.round(h*img.height)]
  const target=(x,y,w,h)=>[Math.round(x*width),Math.round(y*height),
    Math.round(w*width),Math.round(h*height)]
  // Original photo: ~75% page width. New panel: ~88%, with the natural
  // 4:3 source aspect ratio. This is a compositional crop, NOT stretching.
  context.drawImage(img,...rect(.118,.116,.766,.441),...target(.058,.091,.884,.511))
  // Hand-set subtitle remains a separate aligned text block below the photo.
  context.drawImage(img,...rect(.24,.566,.52,.070),...target(.18,.628,.64,.082))
  const output=new THREE.CanvasTexture(canvas)
  output.name='ReframedFirstSpread_'+texture.name
  output.colorSpace=THREE.SRGBColorSpace
  output.anisotropy=8
  output.minFilter=THREE.LinearMipmapLinearFilter
  output.magFilter=THREE.LinearFilter
  output.generateMipmaps=true
  cache.set(texture,output)
  return output
}
