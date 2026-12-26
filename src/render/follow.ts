import * as T from 'three'
import { clamp,ease,mix } from '../core/math'
import { groundY } from '../world/terrain'
import type { Spatial } from '../physics/spatial'
import type { Chassis } from '../vehicle/drive'
import type { Axes } from '../core/input'

export class Follow {
  private range=13
  private eye=0
  private first=true
  private shake=0
  private time=0
  private zoom=13
  constructor(private index:Spatial){}
  jolt(value:number){ this.shake=Math.max(this.shake,Math.min(1,value)) }
  update(camera:T.PerspectiveCamera,p:Chassis,axes:Axes,distance:number,fov:number,dt:number){
    const {yaw,pitch,precision}=axes
    const alpha=this.first?1:ease(9,dt)
    this.time+=dt
    this.zoom=mix(this.zoom,distance*(precision?.67:1),alpha)
    const sx=Math.sin(yaw),cz=-Math.cos(yaw)
    const offset=precision?2.1:0
    const x=p.x-cz*offset,z=p.z+sx*offset
    this.eye=mix(this.eye,p.y+(precision?3.55:4.08),this.first?1:ease(14,dt))
    const lens=precision?fov*.61:fov
    const dy=Math.sin(pitch),flat=Math.cos(pitch)
    let targetRange=this.zoom
    // Clip the camera segment against the same obstacle data as movement.
    for(let d=.65;d<this.zoom;d+=.52){
      const cx=x-sx*flat*d, cy=this.eye+dy*d, cz0=z-cz*flat*d
      if(this.index.query(cx,cz0,.45,s=>cy<s.y+s.h+.6&&cy>s.y-.85)){
        targetRange=Math.max(.86,d-.64);break
      }
    }
    this.range=Math.min(targetRange,mix(this.range,targetRange,alpha))
    const tight=1-clamp((this.range-2)/6,0,1)
    const cx=x-sx*this.range*flat,cz0=z-cz*this.range*flat
    const cy=Math.max(this.eye+dy*this.range+tight*2.8,groundY(cx,cz0)+.94)
    const j=this.shake
    this.shake=Math.max(0,j-dt*4)
    camera.position.set(cx+Math.sin(this.time*73)*.059*j,cy+Math.cos(this.time*60)*.077*j,cz0)
    camera.rotation.set(-pitch-tight*.31-j*.009,-yaw,Math.cos(this.time*47)*.008*j,'YXZ')
    const next=mix(camera.fov,lens,alpha)
    if(Math.abs(next-camera.fov)>.001){
      camera.fov=next;camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    this.first=false
  }
}
