import * as T from 'three'
import {RUN} from '../config/rules'
import { ease,mix } from '../core/math'
import { groundY } from '../world/terrain'
import type { Spatial } from '../physics/spatial'
import type { Chassis } from '../vehicle/drive'
import type { Axes } from '../core/input'

export class Follow {
  private range=13
  private first=true
  private shake=0
  private time=0
  private zoom=13
  constructor(private index:Spatial){}
  jolt(value:number){ this.shake=Math.max(this.shake,Math.min(1,value)) }
  update(camera:T.PerspectiveCamera,p:Chassis,axes:Axes,distance:number,fov:number,dt:number){
    const {yaw,pitch,precision}=axes
    const alpha=this.first?1:ease(15,dt)
    this.time+=dt
    this.zoom=mix(this.zoom,precision?1.35:distance,alpha)
    const sx=Math.sin(yaw),cz=-Math.cos(yaw)
    const {x,z}=p,eye=p.y+RUN.eyeHeight
    const lens=precision?fov*.56:fov
    const dy=Math.sin(pitch),flat=Math.cos(pitch)
    let targetRange=this.zoom
    // Clip the camera segment against the same obstacle data as movement.
    for(let d=.65;d<this.zoom;d+=.52){
      const cx=x-sx*flat*d, cy=eye+dy*d, cz0=z-cz*flat*d
      if(cy<groundY(cx,cz0)+1||this.index.query(cx,cz0,.45,s=>cy<s.y+s.h+.6&&cy>s.y-.85)){
        targetRange=Math.max(.86,d-.64);break
      }
    }
    this.range=Math.min(targetRange,mix(this.range,targetRange,alpha))
    const cx=x-sx*this.range*flat,cz0=z-cz*this.range*flat
    const cy=Math.max(eye+dy*this.range,groundY(cx,cz0)+.94)
    const j=this.shake*(precision?.28:1)
    this.shake=Math.max(0,j-dt*4)
    camera.position.set(cx+Math.sin(this.time*73)*.059*j,cy+Math.cos(this.time*60)*.077*j,cz0)
    camera.rotation.set(-pitch,-yaw,Math.cos(this.time*47)*.008*j,'YXZ')
    const next=mix(camera.fov,lens,alpha)
    if(Math.abs(next-camera.fov)>.001){
      camera.fov=next;camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    this.first=false
  }
}
