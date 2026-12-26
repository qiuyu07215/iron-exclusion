import * as T from 'three'
import {barrierMaterial} from './shield'
import {SLOTS,fittingFor,type Fitting,type Slot,type Hull} from '../config/vehicles'
import {type Chassis} from '../vehicle/drive'
import {Batch} from './geometry'
import {puffTexture,weatheredTexture} from './textures'
import {Mount,rigFor,type Rig,ink,navy,side,edge,hazard,clamps,half,decal,insignia} from './rig'
import {plating,cargo,cell,sensor} from './attachments'
import {carousel} from './carousel'
import {tracks} from './tracks'
import {disposeTree} from './engine'

export const ASSEMBLY:Record<Slot,(rig:Rig,id?:string)=>Mount>={
  drive:tracks, shell:plating, cell, scan:sensor, cargo, pulse:carousel
}

// The fixed frame, suspension and rotation axes are retained across component swaps.
export class Rover {
  readonly root=new T.Group()
  readonly suspension=new T.Group()
  readonly upper=new T.Group()
  readonly shield:T.Mesh<T.SphereGeometry,T.ShaderMaterial>
  readonly mounts=new Map<Slot,Mount>()
  readonly rig:Rig
  readonly frame:T.MeshStandardMaterial
  readonly fitting:Fitting={}
  constructor(readonly hull:Hull,fitting:Fitting={}) {
    const {w,h,d,paint,trim,code,upperZ}=this.rig=rigFor(hull)
    const rim=new Batch(),glow=new Batch()
    this.frame=new T.MeshStandardMaterial({vertexColors:true,map:weatheredTexture(.83),roughness:.66,metalness:.38})
    this.root.add(this.suspension)
    rim.plate(ink,0,h*.49,0,w*.74,h*.56,d*.87,.086,.99)
    rim.plate(navy,0,h*.68,0,w*.835,h*.41,d*.943,.15,.91)
    rim.plate(paint,0,h*.833,-.052,w*.773,h*.37,d*.934,.16,.86)
    rim.plate(side,0,h*1.014,-.095,w*.594,.133,d*.727,.131,.94)
    // Front visor, layered nose and recessed tow eyes.
    const nose=-d*.38
    rim.plate(paint,0,h*.92,nose,w*.531,.44,1.46,.16,.841,-.15)
    rim.plate(ink,0,h*1.022,nose+.21,w*.453,.2,.72,.15,.82,-.11)
    glow.box(0x67eaff,0,h*1.027,nose-.164,w*.332,.083,.115,-.18)
    rim.plate(navy,0,h*.633,-d*.462,w*.492,.46,.61,.128,.95,-.26)
    rim.box(edge,0,h*.56,-d*.494,w*.356,.093,.111)
    for(const s of clamps){
      rim.ring(hazard,s*w*.184,h*.56,-d*.505,.135,.26,0,0,0,12)
      rim.box(trim,s*w*.16,h*.988,nose-.17,.193,.09,1.02,-.16)
      rim.box(ink,s*w*.101,h*.675,-d*.502,.38,.168,.097)
      rim.cyl(edge,s*w*.101,h*.678,-d*.514,.085,.09,6,1,half)
      rim.box(s===1?ink:navy,s*w*.24,h*.584,d*.448,.29,.295,.3)
    }
    decal(this.suspension,insignia(code,'#ece7d5'),0,h*.704,-d*.518,.857,Math.PI)
    this.upper.position.set(0,h,upperZ)
    this.suspension.add(this.upper)
    this.suspension.add(rim.mesh(this.frame),glow.mesh(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false))
    const shade=new T.Mesh(new T.PlaneGeometry(w*1.76,d*1.53),new T.MeshBasicMaterial({map:puffTexture(),transparent:true,color:0x080909,depthWrite:false,opacity:.92,polygonOffset:true,polygonOffsetFactor:-2}))
    shade.rotation.x=-half;shade.position.y=.069;this.root.add(shade)
    this.shield=new T.Mesh(new T.SphereGeometry(1,36,21),barrierMaterial(0x48eaff))
    this.shield.scale.set(w*.663,h*1.25,d*.628);this.shield.position.y=h*.78;this.shield.visible=false
    this.root.add(this.shield)
    this.refit(fitting)
  }
  refit(fitting:Fitting){
    for(const slot of SLOTS){
      const id=fittingFor(slot,fitting[slot])?.id
      const current=this.mounts.get(slot)
      if(current&&current.id===id)continue
      const fresh=ASSEMBLY[slot](this.rig,id)
      if(current){
        current.root.removeFromParent()
        disposeTree(current.root)
      }
      const parent=slot==='drive'?this.root:slot==='scan'||slot==='pulse'?this.upper:this.suspension
      parent.add(fresh.root)
      this.mounts.set(slot,fresh)
      if(id)this.fitting[slot]=id
      else delete this.fitting[slot]
    }
  }
  inspect(amount:number,focus?:Slot) {
    this.frame.color.setScalar(focus?.61:1)
    for(const m of this.mounts.values())m.inspect(amount,focus)
  }
  present(time:number,relativeYaw:number){
    this.upper.rotation.y=-relativeYaw
    for(const [slot,m] of this.mounts)if(slot!=='drive')m.pose(time,0,0,0,.012)
  }
  update(p:Chassis,time:number,kick:number,shield:number,pitch=0) {
    this.root.position.set(p.x,p.y+.026,p.z)
    this.root.rotation.set(p.pitch,-p.yaw,p.roll,'YXZ')
    this.suspension.position.y=p.bob
    this.suspension.rotation.x=-kick*.031
    this.upper.rotation.y=p.yaw-p.upper
    for(const m of this.mounts.values())m.pose(time,p.travel,p.steerTravel,kick,pitch)
    this.shield.visible=shield>0
    this.shield.material.uniforms.strength.value=shield
    this.shield.material.uniforms.clock.value=time
  }
}
