import type {Axes} from '../core/input'
import { approach, clamp, dist2, ease, mix, turn, wrapAngle, type Point } from '../core/math'
import { DRIVE } from '../config/rules'
import type { Stats } from '../config/vehicles'
import type {Spatial,Solid} from '../physics/spatial'
import {groundY, slope, surface, type Ground} from '../world/terrain'

export interface Chassis extends Point {
  yaw:number; upper:number; velocity:number; spin:number;travel:number;steerTravel:number
  y:number; pitch:number;roll:number;bob:number;ground:Ground;bump:number
}
export function chassis(at:Point,yaw=0):Chassis {
  return {x:at.x,z:at.z,y:groundY(at.x,at.z),yaw,upper:yaw,velocity:0,spin:0,travel:0,steerTravel:0,
    ...slope(at.x,at.z,yaw),bob:0,ground:surface(at.x,at.z),bump:0}
}
export function drive(p:Chassis,stats:Stats,input:Axes,index:Spatial,dt:number,crush:(s:Solid)=>void=()=>{}){
  const ground=p.ground=surface(p.x,p.z)
  const traction=stats.waterGrip&&(ground==='water'||ground==='grass')?stats.waterGrip:DRIVE.terrain[ground]
  const ratio=clamp(Math.abs(p.velocity)/stats.speed,0,1)
  const throttle=input.brake?0:input.throttle
  const target=throttle*stats.speed*(throttle<0?DRIVE.reverse:1)*traction
  const old=p.velocity
  const accel=input.brake||old*throttle<0?DRIVE.brake:!throttle?DRIVE.drag:
    Math.abs(old)>Math.abs(target)?DRIVE.offRoadBrake:stats.accel*(.75+.25*traction)
  p.velocity=approach(p.velocity,target,accel*dt)
  const desired=input.steering*stats.turn*(1-ratio*DRIVE.turnSpeedLoss)
  const response=desired===0?24:p.spin*desired<0?28:DRIVE.turnRate
  p.spin=mix(p.spin,desired,ease(response,dt))
  if(!desired&&Math.abs(p.spin)<.002)p.spin=0
  p.yaw=wrapAngle(p.yaw+p.spin*dt)
  p.steerTravel+=p.spin*dt
  p.upper=turn(p.upper,input.yaw,DRIVE.turnLimit*dt)
  const prev={x:p.x,z:p.z}
  const step=p.velocity*dt
  const hit=index.move(p,Math.sin(p.yaw)*step,-Math.cos(p.yaw)*step,stats.radius,crush)
  const moved=Math.sqrt(dist2(prev,p))
  p.travel+=moved*Math.sign(step)
  p.bump=Math.max(0,p.bump-dt)
  if(hit&&moved<Math.abs(step)*.9){
    if(Math.abs(p.velocity)>4)p.bump=.3
    p.velocity*=DRIVE.impactLoss
  }
  const tilt=slope(p.x,p.z,p.yaw)
  const spring=clamp((p.velocity-old)*.087,-.085,.085)
  p.roll=mix(p.roll,tilt.roll-p.spin*ratio*.044,ease(8,dt))
  p.pitch=mix(p.pitch,tilt.pitch+spring,ease(8,dt))
  p.y=groundY(p.x,p.z)
  p.bob=Math.sin(p.travel*2.5)*(.008+.036*(1-traction)*3)*ratio
  return hit
}
