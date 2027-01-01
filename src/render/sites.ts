import * as T from 'three'
import { type Raid } from '../gameplay/raid'
import { RUN } from '../config/rules'
import { PORTS, type Port } from '../config/map'
import type { Cache, CacheKind } from '../inventory/loot'
import {groundY, slope} from '../world/terrain'
import { dist, mix, smooth, TAU } from '../core/math'
import { Batch } from './geometry'
import {puffTexture,weatheredTexture} from './textures'
import {prepareShadows} from './engine'
import { wreck } from './industrial'

export const CACHE_COLOR:Record<CacheKind,number>={
  supply:0xdba64f,industrial:0xe58038,research:0x68cadc,wreck:0xba7551,contract:0x5fddbc,
  rare:0xc48cff,signal:0xffae33,drop:0xd6d2b3,salvage:0x88b198
}
function crate(kind:CacheKind,metal:T.Material,lights:T.Material){
  const b=new Batch(),c=CACHE_COLOR[kind],lit=new Batch()
  const dark=0x1b2a30,steel=0x636d67
  const shell=kind==='research'?0xb8c0b0:kind==='rare'?0x655670:kind==='salvage'?0x4b5551:kind==='contract'?0x517062:kind==='signal'?c:0x987245
  if(kind==='wreck'){
    wreck(b,4.45,1.96,2.815)
    lit.box(c,0,1.839,.068,1.14,.086,.345)
  }else {
    b.plate(dark,0,.627,0,2.57,1.24,1.761,.117,.967)
    b.plate(shell,0,.66,0,2.48,1.181,1.81,.097,.983)
    b.plate(steel,0,1.233,0,2.596,.277,1.907,.106,.94)
    b.plate(shell,0,1.358,0,2.262,.197,1.546,.117,.913)
    for(const s of [-1,1]){
      b.box(dark,s*.817,.777,0,.197,1.435,1.943)
      b.box(steel,s*.817,.761,.99,.246,.27,.11)
      b.box(dark,0,.837,s*.952,1.28,.402,.126)
      lit.box(c,0,.857,s*1.03,.943,.093,.084)
      b.box(dark,1.246*s,.76,0,.11,.494,1)
      lit.box(c,1.316*s,.862,0,.065,.076,.675)
      b.box(dark,s*1.206,.22,0,.283,.25,1.47)
    }
    lit.box(c,0,1.48,0,.76,.055,.19)
    lit.box(c,0,1.48,0,.164,.062,.832)
    if(kind==='signal'){
      b.cyl(dark,1,1.942,.43,.11,2.19,6)
      lit.cyl(c,1,2.978,.43,.212,.522,6)
    }
  }
  const root=new T.Group()
  root.add(b.mesh(metal),lit.mesh(lights,false,false))
  if(kind==='salvage'||kind==='drop')root.scale.setScalar(.681)
  return root
}
function beacon(color:number,h:number,w:number){
  const material=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)}},
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 tint;varying vec2 v;void main(){gl_FragColor=vec4(tint,.55*pow(1.-v.y,1.4));}`,
    transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false
  })
  const m=new T.Mesh(new T.CylinderGeometry(w*.7,w,h,10,1,true),material)
  m.position.y=h*.5
  return m
}
function portModel(p:Port,active:boolean){
  const root=new T.Group(),r=RUN.extractRadius
  const b=new Batch(),col=active?0x62ffcb:0xc3533d
  let signal:{marker:T.Group,beam:T.Mesh}|undefined
  root.position.set(p.x,groundY(p.x,p.z),p.z)
  if(active){
    for(let i=0;i<48;i++){
      const a=i*TAU/48,x=r*Math.sin(a),z=r*Math.cos(a)
      const y=groundY(x+p.x,z+p.z)-root.position.y
      b.box(col,x,y+.143,z,1.52,.18,.461,0,a)
      if(i%6===0){
        b.box(col,x,y+.976,z,.213,1.895,.213)
        b.box(col,x,y+2.096,z,.373,.263,.373)
      }
    }
    const marker=new T.Group(),beam=beacon(col,38,1)
    signal={marker,beam}
    marker.rotation.y=Math.abs(p.x)>0?Math.PI/2:0
    marker.add(beam)
    root.add(marker)
    const ring=new T.Mesh(new T.CylinderGeometry(r,r,4,56,1,true),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.103,depthWrite:false,side:T.DoubleSide}))
    ring.position.y=1.42;root.add(ring)
    const arrows=new Batch()
    for(const y of [5.4,7.3,9.2]){
      arrows.beam(col,[-1.64,y+.93,0],[0,y,0],.28,.27)
      arrows.beam(col,[1.64,y+.93,0],[0,y,0],.28,.27)
    }
    marker.add(arrows.mesh(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false))
  }
  for(const s of [-1,1]){
    const x=Math.abs(p.x)<10?s*16:0,z=x?0:s*16
    const y=groundY(x+p.x,z+p.z)-root.position.y
    b.cyl(col,x,y+13.92,z,2.267,1.01,10)
    b.box(col,x,y+8,z,3.38,.35,3.38)
  }
  root.add(b.mesh(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false))
  return {root,signal}
}
export class Sites{
  readonly root=new T.Group()
  private models=new Map<CacheKind,T.Group>()
  private boxes:T.Group[]=[]
  private metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.24,roughness:.68,map:weatheredTexture()})
  private glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  private spriteMap=puffTexture()
  private ports:ReturnType<typeof portModel>[]=[]
  constructor(private raid:Raid){
    for(const p of PORTS){
      const m=portModel(p,raid.spec.ports.includes(p))
      m.root.name='port-'+p.id
      this.ports.push(m);this.root.add(m.root)
    }
    for(const box of raid.boxes)this.append(box)
  }
  private append(box:Cache){
    let proto=this.models.get(box.kind)
    if(!proto){proto=crate(box.kind,this.metal,this.glow);this.models.set(box.kind,proto)}
    const m=proto.clone()
    prepareShadows(m)
    const tilt=slope(box.x,box.z,0)
    m.rotation.set(tilt.pitch,0,tilt.roll)
    m.position.set(box.x,groundY(box.x,box.z)+.055,box.z)
    const flare=new T.Sprite(new T.SpriteMaterial({map:this.spriteMap,color:CACHE_COLOR[box.kind],transparent:true,opacity:.75,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
    flare.position.set(0,1.72,0);flare.scale.set(2.8,1.48,1);m.add(flare)
    if(box.kind==='signal'||box.kind==='rare')m.add(beacon(CACHE_COLOR[box.kind],box.kind==='rare'?9:27,.27))
    this.boxes.push(m);this.root.add(m)
  }
  update(time:number) {
    const {p,boxes}=this.raid
    for(let i=0;i<boxes.length;i++){
      const b=boxes[i]
      if(!this.boxes[i])this.append(b)
      const m=this.boxes[i],d=dist(b,p)
      m.visible=b.bag.length>0&&d<(b.kind==='signal'?326:142)
      if(!m.visible)continue
      const t=b.kind==='drop'||b.kind==='salvage'?.681:1
      m.scale.setScalar(t*Math.max(.09,Math.min(1,(d-1.3)*.538)))
      const special=b.kind==='signal'&&b.discovered
      m.children[1].visible=special||d<30
      const flare=m.children[2] as T.Sprite
      flare.visible=special||d<RUN.cacheGlow
      flare.material.opacity=special?.69:.28
      flare.position.y=1.712+.128*Math.sin(time*2.2+i)
      if(m.children[3])m.children[3].visible=special
    }
    for(let i=0;i<this.ports.length;i++){
      const {root,signal}=this.ports[i],d=dist(p,PORTS[i])
      root.visible=d<340
      if(signal){
        const {marker,beam}=signal
        marker.visible=d>RUN.extractRadius+1
        marker.position.y=.39*Math.sin(time*2.4)
        // Keep the original distant silhouette beyond the HUD label range.
        const radius=mix(.18,.34,smooth(90,220,d))
        beam.scale.set(radius,1,radius)
      }
    }
  }
}
