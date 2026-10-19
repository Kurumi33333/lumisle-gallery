// Pure policy shared by the runtime and test suite. FPS is a render budget,
// not a simulation time step: GSAP timelines continue to advance in real time.
export function getRenderPolicy({classic=false,introPlaying=false,compact=false,fpsOverride=null}={}) {
  if (classic) return {mode:'classic',frameLoop:'always',fps:0,dpr:1.5,sunShadows:true,deferProps:false}
  const target=[24,30,45,60].includes(Number(fpsOverride)) ? Number(fpsOverride) :
    introPlaying ? 30 : compact ? 30 : 60
  return {
    mode:'balanced',
    frameLoop:'demand',
    fps:target,
    // Desktop renders at least 1.25x (supersampling on 1x screens) and up to the
    // device ratio capped at 2x; never changes at intro completion.
    dpr:compact ? 1 : [1.25, 2],
    sunShadows:true,
    deferProps:introPlaying
  }
}
