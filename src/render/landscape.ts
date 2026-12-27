import * as T from 'three'
import { type Settings } from '../config/settings'
import { HALF, type Weather } from '../config/map'
import { Rng, TAU } from '../core/math'
import type { Layout, Scatter } from '../world/layout'
import { Batch, instances, stoneShape } from './geometry'
import { groundY } from '../world/terrain'
import { makeGround,river } from './ground'
import { decorate, streetLighting } from './details'
import { prepareShadows } from './engine'
import { industry } from './industrial'
import { mountains,Sky } from './sky'
import { puffTexture, weatheredTexture } from './textures'

export function conifer(seed=0){
  const b=new Batch()
  b.cyl(0x544336,0,.27,0,.056,.71,6,.68)
  const p=seed?[0x354937,0x46583b,0x596446,0x747849]:[0x2c4238,0x344d3e,0x415b44,0x52654a]
  const rng=new Rng(99+seed)
  for(let i=0;i<4;i++){
    b.cyl(p[i],0,.349+i*.154,0,.408-i*.064,.395-i*.021,7,.038,.028,i*.64)
    for(let j=0;j<4-i*.52;j++){
      const a=j*TAU/4+i*1.86,t=(.112-i*.021)
      b.cyl(p[Math.max(0,i-(j%2))],Math.sin(a)*t,.33+i*.141+rng.range(-.05,.03),Math.cos(a)*t,.226-i*.034,.278,5,.017,-.54,a)
    }
  }
  return b.geometry()
}
export function deciduous(){
  const b=new Batch()
  b.cyl(0x726454,0,.3,0,.048,.85,6,.67)
  for(let i=0;i<6;i++){
    const angle=i*2.4
    const x=Math.sin(angle)*.128,z=Math.cos(angle)*.128
    b.beam(0x756758,[0,.27,0],[x,.63,z],.032)
    b.add(stoneShape,[0x5d703a,0x867835,0x918547,0xb5903e,0x8d8d47,0xc4a753][i],x,.47+i*.077,z,.314,.416,.365,.24,angle,.31)
  }
  return b.geometry()
}
function stones(){
  const b=new Batch()
  b.add(stoneShape,0x8e8979,0,.22,0,1,.77,.86,.27,.28,-.23)
  b.add(stoneShape,0x756e62,.27,.11,.22,.76,.56,.74,.1,.4,.18)
  return b.geometry()
}
export function grassPatch(){
  const b=new Batch(),r=new Rng(363)
  for(let i=0;i<7;i++){
    const a=r.range(0,TAU)
    b.cyl([0xb29962,0xb6a873,0x797940][i%3],Math.sin(a)*.36,.115,Math.cos(a)*.39,.13,r.range(.33,.72),3,.01,r.range(-.48,.48),a,.23)
  }
  return b.geometry()
}
export function smokeColumns(root:T.Object3D,columns:{x:number;y:number;z:number;size:number}[],color:number,opacity=.29) {
  const tex=puffTexture()
  const items:T.Sprite[]=[]
  const layers=10
  for(let i=0;i<layers*columns.length;i++){
    const mat=new T.SpriteMaterial({map:tex,color,transparent:true,depthWrite:false,opacity})
    const s=new T.Sprite(mat)
    items.push(s);root.add(s)
  }
  return (time:number,rate=1)=>{
    for(let i=0;i<items.length;i++){
      const c=columns[Math.floor(i/layers)],s=items[i]
      const t=(time*.045+i*.1)%1
      s.visible=i%layers<Math.ceil(layers*rate)
      s.position.set(c.x+c.size*(t*1.3+t*t*5.5),c.y+c.size*(t*4+.16),c.z+c.size*Math.sin(i*2.5+t*8)*.32)
      s.scale.setScalar(c.size*(1.1+Math.sqrt(t)*4.4))
      s.material.rotation=i*.4+t*1.4
      s.material.opacity=opacity*(1-t)*Math.min(1,t*16)
    }
  }
}
export function bins(list:Scatter[],cell:number){
  const groups=new Map<string,Scatter[]>()
  for(const p of list){
    const key=Math.floor(p.x/cell)+','+Math.floor(p.z/cell)
    const group=groups.get(key)
    if(group)group.push(p)
    else groups.set(key,[p])
  }
  return groups.values()
}
function buildScenery(root:T.Group,layout:Layout) {
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,metalness:.2,map:weatheredTexture(.87)})
  const foliage=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
  const blocks=new Map<string,Batch>()
  const trees=new Map<number,{mesh:T.InstancedMesh;slot:number}>()
  const forests:Scatter[][]=Array.from({length:4},()=>[])
  const details:T.Object3D[]=[],stands:T.InstancedMesh[]=[]
  for(const p of layout.props){
    if(p.kind==='pine'||p.kind==='birch'||p.kind==='rock'){
      const index=p.kind==='pine'?p.variant%2:p.kind==='birch'?2:3
      forests[index].push({treeId:p.treeId,x:p.x,y:p.y-.08,z:p.z,size:p.kind==='rock'?p.w:p.h,angle:p.variant*1.11,tone:(p.variant+.4)*.12})
    } else {
      const k=Math.floor((p.x+480)/120)+','+Math.floor((p.z+480)/120)
      let b=blocks.get(k)
      if(!b){b=new Batch();blocks.set(k,b)}
      industry(b,p,root)
    }
  }
  const grid=new Batch()
  for(const x of [119,315]){
    for(const [z0,z1] of [[100,196],[196,265]]){
      const y0=groundY(x,z0),y1=groundY(x,z1)
      for(const side of [-1,1])for(let level=0;level<3;level++){
        const xx=x+side*(4.7+1.5*level)
        let prev=[xx,y0+30.36-level*4,z0]
        for(let i=1;i<=20;i++){
          const f=i/20
          const pt=[xx,y0+(y1-y0)*f+30.36-level*4-17*f*(1-f),z0+(z1-z0)*f]
          grid.beam(0x191d22,prev,pt,.083)
          prev=pt
        }
      }
    }
  }
  root.add(grid.mesh(mat,false))
  const chunks:T.Mesh[]=[]
  for(const b of blocks.values()){
    const m=b.mesh(mat)
    chunks.push(m);root.add(m)
  }
  const geos=[conifer(),conifer(1),deciduous(),stones()]
  for(let i=0;i<forests.length;i++){
    const list=forests[i]
    for(const pts of bins(list,185)){
      const mesh=instances(geos[i],foliage,pts,true)
      root.add(mesh);stands.push(mesh)
      pts.forEach((pt,slot)=>{if(pt.treeId!==undefined)trees.set(pt.treeId,{mesh,slot})})
    }
  }
  for(const [list,geo] of [[layout.patches,grassPatch()],[layout.rubble,stones()]] as const){
    for(const pts of bins(list,104)){
      const mesh=instances(geo,foliage,pts)
      mesh.userData.center=mesh.boundingSphere!.center
      root.add(mesh);details.push(mesh)
    }
  }
  return {chunks,details,stands,trees}
}
// Only the fixed map is shared by consecutive sorties. No raid objects belong here.
export class TerrainView {
  readonly root=new T.Group()
  readonly peaks=mountains(HALF+201,-11,1.22,true)
  private readonly scenery:ReturnType<typeof buildScenery>
  private readonly water=river()
  private originals=new Map<number,T.Matrix4>()
  private falling=new Map<number,{start:number;axis:T.Vector3}>()
  private transform=new T.Matrix4()
  private pivot=new T.Vector3()
  private put(id:number,m:T.Matrix4){
    const {mesh,slot}=this.scenery.trees.get(id)!
    mesh.setMatrixAt(slot,m)
    mesh.instanceMatrix.needsUpdate=true
  }
  resetTrees(felled:ReadonlySet<number>){
    for(const [id,m] of this.originals)this.put(id,m)
    this.originals.clear()
    this.falling.clear()
    for(const id of felled)this.fell(id)
  }
  fell(id:number,start?:number,yaw=0){
    const tree=this.scenery.trees.get(id)
    if(!tree||this.originals.has(id))return
    const original=new T.Matrix4()
    tree.mesh.getMatrixAt(tree.slot,original)
    this.originals.set(id,original)
    if(start===undefined)this.put(id,this.transform.makeScale(0,0,0))
    else this.falling.set(id,{start,axis:new T.Vector3(-Math.cos(yaw),0,-Math.sin(yaw))})
  }
  private animateTrees(time:number){
    for(const [id,{start,axis}] of this.falling){
      const t=Math.min(1,(time-start)/.68)
      if(t===1){
        this.put(id,this.transform.makeScale(0,0,0))
        this.falling.delete(id)
        continue
      }
      const original=this.originals.get(id)!
      this.pivot.setFromMatrixPosition(original)
      const angle=Math.min(1,t*(1.05+.85*t))*Math.PI*.49
      this.pivot.y-=Math.max(0,t-.59)**2*35
      this.put(id,this.transform.makeRotationAxis(axis,angle).multiply(original).setPosition(this.pivot))
    }
  }
  constructor(layout:Layout,readonly compact:boolean){
    this.root.add(this.water.water,this.peaks)
    this.scenery=buildScenery(this.root,layout)
    const ground=makeGround(layout,compact)
    this.scenery.chunks.push(...ground)
    this.root.add(...ground)
    this.scenery.details.push(...decorate(layout,this.root,bins))
    prepareShadows(this.root)
  }
  update(pos:T.Vector3,time:number,settings:Settings) {
    this.animateTrees(time)
    this.water.phase.value=time
    const far=[245,330,430][settings.quality]
    for(const o of this.scenery.chunks){
      const sphere=o.geometry.boundingSphere!
      o.visible=pos.distanceToSquared(sphere.center)<(far+sphere.radius)**2
    }
    for(const o of this.scenery.stands){
      const sphere=o.boundingSphere!
      o.visible=pos.distanceToSquared(sphere.center)<(far*.82+sphere.radius)**2
    }
    const near=[121,157,194][settings.quality]
    for(const o of this.scenery.details)o.visible=pos.distanceToSquared(o.userData.center)<near*near
  }
}

export class Landscape {
  readonly sky:Sky
  private readonly lamps:T.Group
  private readonly smoke:ReturnType<typeof smokeColumns>
  constructor(scene:T.Scene,layout:Layout,weather:Weather,settings:Settings,readonly terrain:TerrainView){
    this.sky=new Sky(scene,weather,settings.quality)
    this.lamps=streetLighting(layout,weather)
    terrain.peaks.visible=weather==='clear'||weather==='dust'
    scene.add(terrain.root,this.lamps)
    const stacks=layout.props.filter(p=>p.kind==='stack'||p.kind==='cooler').map(p=>({x:p.x,y:p.y+p.h,z:p.z,size:p.kind==='cooler'?14:5}))
    this.smoke=smokeColumns(scene,stacks,weather==='night'?0x353d44:0x5b594f,.45)
  }
  update(camera:T.Camera,time:number,settings:Settings) {
    const pos=camera.position
    this.sky.update(camera,time)
    this.sky.place(Math.round(pos.x),Math.round(pos.y-3),Math.round(pos.z))
    this.smoke(time,settings.particles/100)
    this.terrain.update(pos,time,settings)
    const range=[92,134,176][settings.quality]
    for(const lamp of this.lamps.children)lamp.visible=pos.distanceToSquared(lamp.position)<range*range
  }
}
