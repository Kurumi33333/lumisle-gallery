import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import * as THREE from 'three'
import { Canvas, useFrame } from '@react-three/fiber'
import { ContactShadows, Float, RoundedBox, useTexture } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, Noise, DepthOfField } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import './styles.css'

const PAGE_W = 2.24
const PAGE_H = 2.98
const PAPER = '#ead8b8'
const SEG_X = 42
const SEG_Z = 16

function damp(current, target, lambda, dt) {
  return THREE.MathUtils.damp(current, target, lambda, dt)
}

function Box({ args, position=[0,0,0], rotation=[0,0,0], color='#fff', roughness=.7, metalness=0, map, bumpMap, bumpScale=.02, radius=.03 }) {
  return <RoundedBox args={args} position={position} rotation={rotation} radius={radius} smoothness={4} castShadow receiveShadow>
    <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} map={map} bumpMap={bumpMap} bumpScale={bumpScale}/>
  </RoundedBox>
}

function EmbossedCover({ leather }) {
  const totalW = PAGE_W * 2 + .52
  const totalH = PAGE_H + .48
  const xCenters = [-(PAGE_W/2+.07), PAGE_W/2+.07]
  return <group position={[0,-.11,0]}>
    <Box args={[totalW,.16,totalH]} color="#3b170c" map={leather} bumpMap={leather} bumpScale={.07} roughness={.76} radius={.11}/>
    {/* raised inner leather panels */}
    {xCenters.map((x,i)=><group key={i} position={[x,.088,0]}>
      <Box args={[PAGE_W+.20,.035,PAGE_H+.19]} color="#4b2112" map={leather} bumpMap={leather} bumpScale={.045} roughness={.73} radius={.075}/>
      {/* gold/debossed double frame */}
      {[-1,1].map(z=><Box key={'h'+z} args={[PAGE_W-.18,.018,.025]} position={[0,.031,z*(PAGE_H/2-.10)]} color="#8d5528" roughness={.4} metalness={.12} radius={.012}/>) }
      {[-1,1].map(x2=><Box key={'v'+x2} args={[[.025,.018,PAGE_H-.20][0],.018,PAGE_H-.20]} position={[x2*(PAGE_W/2-.12),.031,0]} color="#8d5528" roughness={.42} metalness={.10} radius={.012}/>) }
      {/* restrained rosette */}
      <mesh position={[0,.056,0]} rotation={[-Math.PI/2,0,0]} castShadow>
        <torusGeometry args={[.20,.018,10,40]}/><meshStandardMaterial color="#8d5528" roughness={.44} metalness={.12}/>
      </mesh>
      <mesh position={[0,.058,0]} rotation={[-Math.PI/2,0,Math.PI/4]} castShadow>
        <torusGeometry args={[.12,.012,8,4]}/><meshStandardMaterial color="#8d5528" roughness={.44} metalness={.12}/>
      </mesh>
    </group>)}
    {/* spine with five raised bands */}
    <Box args={[.28,.24,totalH+.12]} position={[0,.04,0]} color="#2a0f07" map={leather} bumpMap={leather} bumpScale={.055} roughness={.8} radius={.13}/>
    {[-1.16,-.58,0,.58,1.16].map((z,i)=><Box key={i} args={[.34,.055,.07]} position={[0,.17,z]} color="#6f3518" roughness={.52} metalness={.04} radius={.025}/>) }
    {/* subtle brass corners */}
    {[[-2.37,1.61],[-2.37,-1.61],[2.37,1.61],[2.37,-1.61]].map(([x,z],i)=><mesh key={i} position={[x,.10,z]} rotation={[-Math.PI/2,0,i*Math.PI/2]} castShadow>
      <circleGeometry args={[.14,3]}/><meshStandardMaterial color="#a16b34" metalness={.28} roughness={.38}/>
    </mesh>)}
  </group>
}

function PageStack({ side=1 }) {
  const x = side*(PAGE_W/2+.035)
  return <group position={[x,.005,0]}>
    {Array.from({length:11}).map((_,i)=><Box key={i} args={[PAGE_W-.07,.012,PAGE_H-.05]} position={[0,i*.010,0]} color={i%3===0?'#dfc79f':i%2?'#ead9b7':'#e5d1ac'} roughness={.96} radius={.025}/>) }
  </group>
}

function PaperMaterial({ texture, side=THREE.FrontSide }) {
  return <meshPhysicalMaterial map={texture} color={PAPER} roughness={.91} sheen={.55} sheenColor="#fff2d7" side={side} clearcoat={.015} clearcoatRoughness={.8}/>
}

function StaticPage({ side, texture }) {
  return <mesh position={[side*PAGE_W/2,.145,0]} rotation={[-Math.PI/2,0,side===-1?Math.PI:0]} castShadow receiveShadow>
    <planeGeometry args={[PAGE_W,PAGE_H,2,2]}/>
    <PaperMaterial texture={texture} side={THREE.DoubleSide}/>
  </mesh>
}

function createPageGeometry() {
  const g = new THREE.PlaneGeometry(PAGE_W,PAGE_H,SEG_X,SEG_Z)
  const p = g.attributes.position
  for (let i=0;i<p.count;i++) {
    const x = p.getX(i) + PAGE_W/2
    const z = p.getY(i)
    p.setXYZ(i,x,0,z)
  }
  g.computeVertexNormals()
  return g
}

function TurningPage({ frontTexture, backTexture, flipped, onToggle }) {
  const geometry = useMemo(createPageGeometry,[])
  const base = useMemo(()=>Float32Array.from(geometry.attributes.position.array),[geometry])
  const progress = useRef(0)
  const front = useMemo(()=>frontTexture.clone(),[frontTexture])
  const back = useMemo(()=>backTexture.clone(),[backTexture])

  useEffect(()=>{
    front.colorSpace = THREE.SRGBColorSpace
    back.colorSpace = THREE.SRGBColorSpace
    back.wrapS = THREE.RepeatWrapping
    back.repeat.x = -1
    back.offset.x = 1
    front.needsUpdate = back.needsUpdate = true
  },[front,back])

  useFrame((_,dt)=>{
    progress.current = damp(progress.current, flipped?1:0, 4.7, dt)
    const p = progress.current
    const positions = geometry.attributes.position
    const rigid = Math.PI*p
    const curlAmp = Math.sin(Math.PI*p)*1.02
    const step = PAGE_W/SEG_X
    const cx = new Float32Array(SEG_X+1)
    const cy = new Float32Array(SEG_X+1)
    cx[0]=0;cy[0]=0
    for(let j=1;j<=SEG_X;j++){
      const t=(j-.5)/SEG_X
      const local = rigid + curlAmp*(.84*Math.sin(Math.PI*t)-.12*Math.sin(2*Math.PI*t))
      cx[j]=cx[j-1]+step*Math.cos(local)
      cy[j]=cy[j-1]+step*Math.sin(local)
    }
    for(let i=0;i<positions.count;i++){
      const ox=base[i*3], oz=base[i*3+2]
      const t=THREE.MathUtils.clamp(ox/PAGE_W,0,1)
      const idx=Math.min(SEG_X,Math.round(t*SEG_X))
      const arch=Math.sin(Math.PI*p)*.065*Math.sin(Math.PI*t)
      const twist=Math.sin(Math.PI*p)*.028*Math.sin(Math.PI*t)*(oz/(PAGE_H/2))
      positions.setXYZ(i,cx[idx],.17+cy[idx]+arch,oz+twist)
    }
    positions.needsUpdate=true
    geometry.computeVertexNormals()
  })

  const click = e => { e.stopPropagation(); onToggle() }
  return <group onClick={click}>
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshPhysicalMaterial map={front} color={PAPER} roughness={.88} sheen={.62} sheenColor="#fff0d1" side={THREE.FrontSide}/>
    </mesh>
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshPhysicalMaterial map={back} color={PAPER} roughness={.90} sheen={.55} sheenColor="#fff0d1" side={THREE.BackSide}/>
    </mesh>
  </group>
}

function VintageBook({position,rotation=[0,0,0],scale=1,color='#4b2414',title='TRAVEL'}){
  return <group position={position} rotation={rotation} scale={scale}>
    <Box args={[1.45,.20,.82]} color={color} roughness={.80} radius={.06}/>
    <Box args={[1.34,.11,.72]} position={[0,.13,0]} color="#d7c099" roughness={.96} radius={.025}/>
    <Box args={[.10,.225,.84]} position={[-.68,.02,0]} color="#24120b" roughness={.80} radius={.03}/>
    <mesh position={[-.695,.14,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[[.62,.18][0],.18]}/><meshBasicMaterial color="#bd8a4e" transparent opacity={.9}/></mesh>
  </group>
}

function CameraProp(){
  return <group position={[3.62,.33,-1.28]} rotation={[0,-.34,.02]}>
    <Box args={[1.28,.72,.64]} color="#151515" roughness={.47} radius={.07}/>
    <Box args={[.47,.76,.68]} position={[-.40,0,0]} color="#71492a" roughness={.68} radius={.05}/>
    <mesh position={[.38,.02,.39]} rotation={[Math.PI/2,0,0]} castShadow><cylinderGeometry args={[.31,.37,.48,48]}/><meshStandardMaterial color="#0f0f0f" metalness={.42} roughness={.28}/></mesh>
    <mesh position={[.38,.02,.65]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.22,.22,.04,48]}/><meshPhysicalMaterial color="#263e4f" metalness={.55} roughness={.12} clearcoat={.7}/></mesh>
    <Box args={[.26,.11,.16]} position={[-.26,.42,0]} color="#ada08b" roughness={.34} metalness={.46} radius={.025}/>
  </group>
}

function Pen(){
  return <group position={[-3.18,.15,1.74]} rotation={[0,.53,.02]}>
    <mesh rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.055,.055,1.72,28]}/><meshStandardMaterial color="#17100c" roughness={.33}/></mesh>
    <mesh position={[.35,0,0]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.062,.062,.12,28]}/><meshStandardMaterial color="#c09147" metalness={.63} roughness={.27}/></mesh>
  </group>
}

function Letter(){
  return <mesh position={[-3.27,.005,1.34]} rotation={[-Math.PI/2,0,-.12]} receiveShadow>
    <planeGeometry args={[2.45,.95]}/><meshStandardMaterial color="#d9c092" roughness={.94}/>
  </mesh>
}

function Scene({flipped,onToggle}){
  const [left,right,turn,leather,wood]=useTexture(['/textures/page-left.jpg','/textures/page-right.jpg','/textures/page-turn.jpg','/textures/leather.jpg','/textures/wood.jpg'])
  const world=useRef()
  wood.wrapS=wood.wrapT=THREE.RepeatWrapping;wood.repeat.set(1.25,1.25)
  for(const t of [left,right,turn,leather,wood]) t.colorSpace=THREE.SRGBColorSpace

  useFrame(({pointer},dt)=>{
    if(!world.current)return
    world.current.rotation.z=damp(world.current.rotation.z,-.018+pointer.x*.015,3,dt)
    world.current.rotation.x=damp(world.current.rotation.x,.018-pointer.y*.010,3,dt)
  })

  return <>
    <color attach="background" args={['#140b07']}/>
    <fog attach="fog" args={['#140b07',8.5,17]}/>
    <hemisphereLight intensity={.24} color="#ffd6a0" groundColor="#1b0905"/>
    <directionalLight position={[-4.2,7.3,4.8]} intensity={3.2} color="#ffd19a" castShadow shadow-mapSize={[2048,2048]} shadow-bias={-.00015}/>
    <pointLight position={[3.4,2.8,-.9]} intensity={10} distance={8} color="#ffad61"/>
    <pointLight position={[-4.5,3.2,-4]} intensity={3.1} distance={9} color="#8498b5"/>

    <mesh position={[0,-.42,0]} receiveShadow>
      <boxGeometry args={[13,.45,8.6]}/><meshStandardMaterial map={wood} color="#684022" roughness={.66} bumpMap={wood} bumpScale={.028}/>
    </mesh>

    <group ref={world}>
      <VintageBook position={[-3.77,-.04,-1.02]} rotation={[0,.16,0]} color="#31372d" scale={1.03}/>
      <VintageBook position={[-3.63,.17,-1.10]} rotation={[0,-.06,0]} color="#59291a" scale={.96}/>
      <VintageBook position={[-3.54,.37,-1.01]} rotation={[0,.10,0]} color="#352117" scale={.87}/>
      <CameraProp/><Pen/><Letter/>

      <Float speed={1.0} rotationIntensity={.022} floatIntensity={.035}>
        <group position={[0,.12,.12]} rotation={[0.02,-.025,-.012]}>
          <EmbossedCover leather={leather}/>
          <PageStack side={-1}/><PageStack side={1}/>
          <StaticPage side={-1} texture={left}/>
          <StaticPage side={1} texture={right}/>
          <TurningPage frontTexture={turn} backTexture={right} flipped={flipped} onToggle={onToggle}/>
        </group>
      </Float>
    </group>

    <ContactShadows position={[0,-.17,0]} opacity={.72} scale={10.5} blur={2.4} far={4.5}/>
    <EffectComposer multisampling={4}>
      <DepthOfField focusDistance={.019} focalLength={.04} bokehScale={1.25} height={540}/>
      <Bloom luminanceThreshold={1.18} mipmapBlur intensity={.22}/>
      <Noise opacity={.022} blendFunction={BlendFunction.SOFT_LIGHT}/>
      <Vignette eskil={false} offset={.18} darkness={.64}/>
    </EffectComposer>
  </>
}

function App(){
  const [flipped,setFlipped]=useState(false)
  const toggle=()=>setFlipped(v=>!v)
  return <div className="app">
    <Canvas shadows camera={{position:[0,5.12,6.45],fov:38}} gl={{antialias:true,toneMapping:THREE.ACESFilmicToneMapping,toneMappingExposure:1.03}} onCreated={({camera})=>camera.lookAt(0,.05,-.05)}>
      <Suspense fallback={null}><Scene flipped={flipped} onToggle={toggle}/></Suspense>
    </Canvas>
    <div className="grain"/>
    <header className="heroCopy"><h1>Lumisle Gallery</h1><p>YOUR STORIES. A BRIGHTER PLACE.</p></header>
    <div className="meta"><span>A 3D PHOTO ALBUM<br/>FOR YOUR BROWSER</span><i></i><span className="icons">♫　⛶　•••</span></div>
    <div className="badge">HERO SCENE · R3F PROTOTYPE 02</div>
    <div className="hint">CLICK THE TURNING PAGE</div>
    <div className="pager"><button onClick={()=>setFlipped(false)}>‹</button><span>{flipped?'10':'8'} / 32</span><button onClick={()=>setFlipped(true)}>›</button></div>
  </div>
}

createRoot(document.getElementById('root')).render(<App/>)
