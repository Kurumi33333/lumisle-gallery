// A centered, front-facing camera in place of the rejected off-axis P4 look.
// Camera X equals aim X: no sideways perspective. Keep physical book alignment,
// animated pages, light rig, and model geometry as they are.
export const isFrontCamera = (search='') =>
  new URLSearchParams(search).get('cameraPass') === 'front'

export const FRONT_CAMERA = Object.freeze({
  position: Object.freeze([0.0123, 0.515, 0.885]),
  target: Object.freeze([0.0123, 0.043, -0.045]),
  desktopZoom: 1.235,
  portraitZoom: 1.10,
})

export function frontFraming(aspect,userZoom=1) {
  const a=Number.isFinite(aspect)&&aspect>0?aspect:16/9
  const zoom=Number.isFinite(userZoom)&&userZoom>0?userZoom:1
  const t=Math.min(1,Math.max(0,(a-0.95)/0.55))
  const k=t*t*(3-2*t)
  return {
    zoom:zoom*(FRONT_CAMERA.portraitZoom+(FRONT_CAMERA.desktopZoom-FRONT_CAMERA.portraitZoom)*k),
    targetX:FRONT_CAMERA.target[0],
    targetY:FRONT_CAMERA.target[1],
    targetZ:FRONT_CAMERA.target[2],
  }
}
