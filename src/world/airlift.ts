import {PORTS} from '../config/map'
import {FIELD_MODULES} from '../config/vehicles'
import {dist2,offset,Rng,TAU,type Point} from '../core/math'
import {loot,type Cache} from '../inventory/loot'
import type {Layout} from './layout'
import {districtAt,groundY,surface} from './terrain'

export const FLIGHT={earliest:52,latest:117,release:10,land:18,end:26,speed:17.5} as const
export interface Airlift extends Point {
  start:number;yaw:number;floor:number;altitude:number;boxId?:number
}
export function arrival(seed:number){
  return new Rng(seed).fork(847).int(FLIGHT.earliest,FLIGHT.latest)
}
export function flyOver(seed:number,layout:Layout,boxes:Cache[],p:Point,heading:number):Airlift|undefined{
  const rng=new Rng(seed).fork(973),side=rng.chance(.5)?1:-1
  for(let i=0;i<220;i++){
    const angle=heading+(i<40?rng.range(-.43,.43):rng.next()*TAU)
    const q=offset(p,angle,rng.range(106,149))
    if(layout.index.blocked(q.x,q.z,8)||surface(q.x,q.z)==='water')continue
    if(boxes.some(b=>dist2(b,q)<15**2)||PORTS.some(a=>dist2(a,q)<38**2))continue
    const yaw=angle+side*Math.PI/2,floor=groundY(q.x,q.z)
    let altitude=Math.max(floor,groundY(p.x,p.z))+43
    // Raise the entire flight above any roof or ridge intersecting the carrier corridor.
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    for(const s of layout.props){
      const dx=s.x-q.x,dz=s.z-q.z
      if(Math.abs(dx*cos+dz*sin)>Math.max(s.w,s.d)*.56+11)continue
      const along=dx*sin-dz*cos
      if(along< -215||along>322)continue
      altitude=Math.max(altitude,s.y+s.h+12)
    }
    for(let k=-204;k<=313;k+=14){
      const at=offset(q,yaw,k)
      altitude=Math.max(altitude,groundY(at.x,at.z)+18)
    }
    if(altitude-floor>52&&i<22)continue
    return {...q,start:arrival(seed),floor,altitude,yaw}
  }
}
export function landCache(seed:number,f:Airlift,id:number):Cache{
  const zone=districtAt(f),rng=new Rng(seed).fork(974)
  const bag=loot(rng,'rare',zone)
  bag.unshift({id:rng.pick(FIELD_MODULES).id,qty:1})
  return {id,x:f.x,z:f.z,zone,kind:'rare',bag,opened:false,discovered:false}
}
