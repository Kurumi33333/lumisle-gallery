// P4 lens/angle study — a genuinely different 3/4 photograph of the book,
// not another lighting slider. Opt-in. Book pose, page physics, camera motion
// timeline and all authored GLB geometry are unchanged.
export const isObliqueCamera = (search='') =>
  new URLSearchParams(search).get('cameraPass') === 'oblique'

export const OBLIQUE_CAMERA = Object.freeze({
  position: Object.freeze([0.235, 0.395, 0.790]),
  target: Object.freeze([0.010, 0.064, 0.052]),
  desktopZoom: 1.42,
  portraitZoom: 1.10,
})

export function obliqueFraming(aspect,userZoom=1){
  const a=Number.isFinite(aspect) && aspect>0 ? aspect : 16/9
  const z=Number.isFinite(userZoom) && userZoom>0 ? userZoom : 1
  const t=Math.min(1,Math.max(0,(a-0.95)/0.6))
  const smooth=t*t*(3-2*t)
  return {
    zoom:z*(OBLIQUE_CAMERA.portraitZoom+(OBLIQUE_CAMERA.desktopZoom-OBLIQUE_CAMERA.portraitZoom)*smooth),
    targetX:OBLIQUE_CAMERA.target[0],
    targetY:OBLIQUE_CAMERA.target[1],
    targetZ:OBLIQUE_CAMERA.target[2],
  }
}
