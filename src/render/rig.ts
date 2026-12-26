import * as T from 'three'
import {VEHICLES, fittingFor, type Hull, type Slot} from '../config/vehicles'
import { Batch, type Tint } from './geometry'
import {Rng} from '../core/math'
import {surfaceCanvas,texture,weatheredTexture} from './textures'
import {prepareShadows} from './engine'

export const ink=0x161f25, navy=0x253337, side=0x3b494a, edge=0x72807d, rubber=0x212526
export const grey=0x8e9388, ivory=0xeae4cc, hazard=0xf4ad32, rust=0x743f2b, cyan=0x53eeee
export const half=Math.PI/2
export const clamps=[-1,1]
export const hullDimensions:Record<Hull,{width:number;length:number;height:number}>={
  courier:{width:3.95,length:5.76,height:1.46},atlas:{width:4.62,length:6.65,height:1.78},
  bastion:{width:5.25,length:7.12,height:1.99},mason:{width:4.8,length:7.35,height:1.92}
}

export function insignia(code:string,accent:string){
  const {canvas,g}=surfaceCanvas(512,176)
  g.fillStyle=accent
  g.font='bold 154px "Bahnschrift","Arial Narrow",sans-serif'
  g.textBaseline='middle';g.textAlign='center';g.fillText(code,251,99,452)
  const r=new Rng(73)
  for(let i=0;i<800;i++)g.clearRect(r.int(0,511),r.int(0,175),r.int(1,5),r.int(1,3))
  return new T.MeshBasicMaterial({map:texture(canvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
}
export function decal(parent:T.Object3D,mat:T.Material,x:number,y:number,z:number,width:number,angle:number) {
  const m=new T.Mesh(new T.PlaneGeometry(width,width*.344),mat);m.position.set(x,y,z);m.rotation.y=angle;parent.add(m)
}
export function steelMix(light:boolean){return light?grey:navy}
export function vent(b:Batch,x:number,y:number,z:number,w:number,d:number,count:number){
  b.box(ink,x,y,z,w,.084,d)
  for(let i=0;i<count;i++)b.box(side,x,y+.058,z-d*.437+i*d*.875/(count-1),w*.89,.078,d*.44/count,-.12)
}
export function pack(b:Batch,x:number,y:number,z:number,w:number,h:number,d:number,c:Tint){
  b.plate(ink,x,y,z,w+.07,h,d+.07,.1,.99)
  b.plate(c,x,y+.04,z,w,h+.02,d,.085,.98)
  for(const s of clamps){
    b.box(navy,x+s*w*.29,y+.04,z,w*.09,h+.078,d+.061)
    b.box(grey,x+s*w*.29,y+.02,z+d*.52,.11,.17,.044)
  }
}
export function lampCluster(b:Batch,lit:Batch,x:number,y:number,z:number,s:number) {
  b.plate(navy,x,y,z,.88,.38,.32,.16,.96)
  b.box(ink,x,y,z-.164,.66,.24,.065)
  lit.box(0xfff0c6,x+s*.083,y+.015,z-.207,.388,.105,.034)
  lit.box(0xf09031,x-s*.207,y+.015,z-.207,.115,.105,.036)
  for(const sign of clamps)b.box(edge,x+sign*.32,y,z-.225,.038,.25,.069)
}
export function antenna(b:Batch,x:number,y:number,z:number,h:number,c:Tint){
  b.cyl(ink,x,y+.091,z,.17,.24,8)
  b.cyl(grey,x,y+.22,z,.09,.28,8)
  b.cyl(navy,x,y+h*.5+.19,z,.044,h,6,.6)
  b.cyl(c,x,y+h+.17,z,.057,.21,6)
}
export function hazardLines(b:Batch,x:number,y:number,z:number,count:number,side=1){
  for(let i=0;i<count;i++){
    b.box(i%2?ink:hazard,x,y,z+(i-(count-1)*.5)*.136,.028,.235,.095,.4*side)
  }
}


export function rigFor(hull:Hull) {
  const {width:w,length:d,height:h}=hullDimensions[hull]
  const light=hull==='courier',utility=hull==='mason',heavy=hull==='bastion'
  const {paint,trim,code}=VEHICLES[hull],cheeks=heavy?0x8f4135:paint
  const width=light?.78:heavy?1.12:.958
  return {hull,light,utility,heavy,w,d,h,paint,trim,code,cheeks,width,sideX:w*.5-width*.5,
    r:light?.505:heavy?.65:.603,
    upperZ:utility?-.985:light?-.322:-.093,
    tw:light?2.26:heavy?3.86:utility?2.84:3.27,
    td:light?2.36:heavy?3.92:utility?2.76:3.29,
    th:light?.91:heavy?1.36:1.12}
}
export type Rig=ReturnType<typeof rigFor>
export type Pose=(time:number,travel:number,turn:number,kick:number,pitch:number)=>void

// A mount owns its geometry and material lifetimes. Splitting left/right groups lets
// the inspection view separate them without touching the simulation or original mesh.
export class Mount{
  readonly root=new T.Group()
  readonly metal:T.MeshStandardMaterial
  readonly lit=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  readonly tier:number
  readonly accent:number
  private pieces:{group:T.Group;offset:T.Vector3}[]=[]
  pose:Pose=()=>{}
  constructor(readonly slot:Slot,readonly id?:string){
    this.tier=fittingFor(slot,id)?.tier??0
    this.accent=this.tier===3?0x9ffded:this.tier===2?0xffbe62:this.tier===1?0x54dfff:cyan
    this.root.name=slot+'/'+(id||'factory')
    this.root.userData.slot=slot
    this.metal=new T.MeshStandardMaterial({vertexColors:true,map:['shell','pulse'].includes(slot)?weatheredTexture(.83):null,roughness:.65,metalness:.38})
  }
  piece(x:number,y:number,z:number){
    const group=new T.Group()
    this.pieces.push({group,offset:new T.Vector3(x,y,z)})
    this.root.add(group)
    return group
  }
  assemble(){
    prepareShadows(this.root)
    return this
  }
  inspect(amount:number,focus?:Slot) {
    for(const {group,offset} of this.pieces)group.position.copy(offset).multiplyScalar(amount)
    const active=focus===this.slot
    this.metal.color.setScalar(!focus||active?1:.46)
    this.metal.emissive.setHex(active?0xe28926:0x000000)
    this.metal.emissiveIntensity=active?.37:0
    this.lit.color.setScalar(!focus||active?1:.63)
  }
}
