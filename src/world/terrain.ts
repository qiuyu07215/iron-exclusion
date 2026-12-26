import {BRIDGES,DISTRICTS,HALF,POOLS,ROWS,type Zone} from '../config/map'
import {clamp,dist2,mix,noise,smooth,sq,type Point} from '../core/math'
import {trailDist} from './trails'

export type Ground='road'|'grass'|'earth'|'water'|'deck'
export const WATER_Y=-3.8
export function shore(x:number,z:number){
  for(const pool of POOLS){
    const dx=x-pool.x,dz=z-pool.z
    if(Math.abs(dx)>pool.rx*1.49||Math.abs(dz)>pool.rz*1.49)continue
    const radius=Math.sqrt(sq(dx/pool.rx)+sq(dz/pool.rz))
    if(radius>1.49)continue
    const d=radius+.051*Math.sin(x*.17+z*.045)+.037*Math.cos(z*.24-x*.16)
    if(d<1.36)return {d,y:pool.level}
  }
}
export function riverZ(x:number){return -99+Math.sin(x*.021)*9+Math.sin(x*.047)*3}
export function columnDist(x:number){
  let d=1e8
  for (const col of BRIDGES) d=Math.min(d,Math.abs(x-col))
  return d
}
export function roadDist(x:number,z:number){
  let d=columnDist(x)
  for(const row of ROWS)d=Math.min(d,Math.abs(z-row))
  return d
}
export function onBridge(x:number,z:number){return Math.abs(z-riverZ(x))<26 && columnDist(x)<8.6}
export function districtAt(p:Point):Zone{
  for(const d of DISTRICTS) if(dist2(d,p)<d.r*d.r)return d.id
  if(p.z>269 && p.z<406 && Math.abs(p.x)<105)return 'entry'
  return 'road'
}
export function surface(x:number,z:number):Ground {
  if(onBridge(x,z))return 'deck'
  if(Math.abs(z-riverZ(x))<11||(shore(x,z)?.d??2)<1)return 'water'
  const road=roadDist(x,z)
  if(road<6.4)return 'road'
  if(road<9||Math.abs(x)<79&&z>260&&z<390||trailDist(x,z)<5.2)return 'earth'
  for(const d of DISTRICTS) if(d.id!=='wood'&&sq(d.x-x)+sq(d.z-z)<sq(d.r*.86))return 'earth'
  return 'grass'
}

// Height samples are shared by static mesh generation, contact, navigation and the map.
export function elevation(x:number,z:number){
  const mountain=26*Math.exp(-sq((x+254)/141)-sq((z+245)/105))
  const north=8*smooth(-102,-268,z)
  const valley=1.55*Math.sin(x*.026+z*.01)+1.32*Math.cos(z*.035)+1.6*Math.sin((x-z)*.015)
  let hills=1
  for(const d of DISTRICTS)if(d.id!=='wood'){
    const dx=x-d.x,dz=z-d.z
    if(Math.abs(dx)<146&&Math.abs(dz)<146)hills=Math.min(hills,smooth(d.r*.74,d.r*1.12,Math.sqrt(dx*dx+dz*dz)))
  }
  if(z>235&&z<405)hills=Math.min(hills,smooth(36,102,Math.abs(x)))
  const rough=smooth(6,32,roadDist(x,z))*smooth(3,16,trailDist(x,z))
  const dunes=rough*(.35+6.2*hills+mountain*.27)
  const rolling=valley*(.28+hills*.66)+(noise(x*.025,z*.025)-.35)*dunes*1.65
  const edge=smooth(HALF-30,HALF+70,Math.max(Math.abs(x),Math.abs(z)))
  // Three eroded benches above the ore pit, a high listening plateau and the old sea cliffs.
  let outer=0
  if(z< -302&&x< -301){
    const r=Math.hypot(x+520,z+500)+6*Math.sin(.043*x+.036*z)
    outer=(smooth(81,111,r)*7+smooth(121,145,r)*10+smooth(150,173,r)*8)*(1-smooth(174,196,r))
    outer+=13*smooth(382,522,-x)*smooth(310,448,-z)
  }
  if(x>325&&z< -290)outer=26*smooth(329,478,x)*smooth(294,468,-z)
  if(z>370&&x< -290)outer=16*smooth(374,456,z)*(1-smooth(456,595,z))*(1-smooth(0,80,Math.abs(x+372)))
  if(z>328&&x>300)outer=11*smooth(338,449,z)*smooth(312,450,x)
  const y=north+mountain+outer+rolling+edge*(24+noise(x*.025,z*.021)*24)
  const bankPool=shore(x,z)
  if(bankPool){
    const {d,y:level}=bankPool
    const shoreHeight=level+clamp((d-1)*8,-1.72,1.39)
    return mix(shoreHeight,y,smooth(1.16,1.36,d))
  }
  const river=Math.abs(z-riverZ(x))
  if(river>36)return y
  const bank=mix(Math.max(-1.35,y),y,smooth(20,36,river))
  const bed=mix(-5.45,bank,smooth(5,35,river))
  return mix(bed,bank,1-smooth(6.8,9.8,columnDist(x)))
}
export function groundY(x:number,z:number) {
  const y=elevation(x,z),lake=shore(x,z)
  if(lake&&lake.d<1)return Math.max(y,lake.y-.38)
  return Math.abs(z-riverZ(x))<=16?Math.max(y,WATER_Y-.38):y
}
export function slope(x:number,z:number,yaw:number) {
  const sx=Math.sin(yaw)*1.65, sz=-Math.cos(yaw)*1.65
  const front=(groundY(x+sx,z+sz)-groundY(x-sx,z-sz))/3.3
  const side=(groundY(x-sz,z+sx)-groundY(x+sz,z-sx))/3.3
  return {pitch:clamp(Math.atan(front),-.46,.46),roll:clamp(Math.atan(side),-.4,.4)}
}
