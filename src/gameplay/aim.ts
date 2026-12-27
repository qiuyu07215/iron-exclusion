import {RUN} from '../config/rules'
import {groundY} from '../world/terrain'
import {intersects,type Spatial} from '../physics/spatial'
import type {Chassis} from '../vehicle/drive'

export function cover(index:Spatial,x:number,y:number,z:number,r:number){
  return index.query(x,z,r,s=>y<=s.y+s.h+r&&y>=s.y-r&&intersects(s,x,z,r))
}

// The camera slides along this ray, including during zoom and wall avoidance.
// Converge the lower gun on its first visible surface. Open sky stays parallel.
export function sightSlope(p:Chassis,pitch:number,index:Spatial){
  const dx=Math.sin(p.upper),dz=-Math.cos(p.upper),slope=-Math.tan(pitch)
  const eye=p.y+RUN.eyeHeight
  const touches=(d:number)=>{
    const x=p.x+dx*d,z=p.z+dz*d,y=eye+slope*d
    return y<=groundY(x,z)||cover(index,x,y,z,.04)
  }
  for(let d=.5;d<=RUN.pulseSpeed*RUN.pulseLife;d+=.5){
    if(!touches(d))continue
    let lo=d-.5,hi=d
    for(let i=0;i<6;i++){
      const mid=(lo+hi)*.5
      if(touches(mid))hi=mid
      else lo=mid
    }
    return slope+(RUN.eyeHeight-RUN.gunHeight)/Math.max(1,hi)
  }
  return slope
}
