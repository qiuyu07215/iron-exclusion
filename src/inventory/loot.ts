import {type Zone} from '../config/map'
import {ITEMS, type Family} from '../config/items'
import {Rng, type Point} from '../core/math'
import {put, sortBag, type Bag} from './bag'
import type {BotKind} from '../config/bots'

export const CACHE_NAMES={
  supply:'野外补给箱',industrial:'工业零件箱',research:'研究储藏箱',wreck:'载具残骸',contract:'任务密封箱',
  rare:'稀有物资舱',signal:'异常信号舱',salvage:'机械残件',drop:'落地货袋'
}
export type CacheKind=keyof typeof CACHE_NAMES
export interface Cache extends Point {
  id:number;kind:CacheKind;zone:Zone;bag:Bag;opened:boolean;discovered:boolean
}
const GROUPS:Record<CacheKind,Family[]>={
  supply:[0,0,1,2,3,3],industrial:[0,0,1,3,4,4],research:[1,2,4,5,5,6],
  wreck:[0,1,3,3,4],contract:[6,6,5],rare:[1,2,4,5],signal:[2,4,5,6],
  salvage:[0,1,2,4],drop:[]
}
const TABLE:Record<CacheKind,number[]>={
  supply:[58,91,99,100,100],industrial:[38,83,98,100,100],research:[14,48,88,99,100],
  wreck:[53,89,99,100,100],contract:[0,39,87,99,100],rare:[0,5,68,97,100],
  signal:[0,0,32,86,100],salvage:[44,84,99,100,100],drop:[0,0,0,0,0]
}
const ZONE_POOL:Record<Zone,CacheKind[]>={
  mill:['industrial','industrial','industrial','wreck','contract','supply'],
  yard:['supply','supply','industrial','wreck','supply'],
  power:['industrial','research','research','supply','contract'],
  lab:['research','research','research','contract','rare'],
  wood:['supply','wreck','contract','supply','research'],
  town:['supply','industrial','contract','wreck','research'],
  quarry:['industrial','industrial','rare','contract','wreck'],
  array:['research','contract','research','rare','industrial'],
  breaker:['wreck','wreck','industrial','contract','supply'],
  farm:['research','supply','supply','industrial','wreck'],
  entry:['supply','industrial','supply'],road:['supply','wreck','industrial']
}
export function rollCacheKind(zone:Zone,rng:Rng){return rng.pick(ZONE_POOL[zone])}
function rollItem(rng:Rng,kind:CacheKind,zone:Zone){
  const biased=rng.chance(.45)
  const group:Family=kind==='contract'?6:
    biased&&(zone==='power'||zone==='farm')?2:biased&&(zone==='lab'||zone==='array')?5:
    biased&&(zone==='mill'||zone==='quarry')?4:biased&&zone==='breaker'?0:rng.pick(GROUPS[kind])
  const roll=rng.range(0,100)
  const rarity=TABLE[kind].findIndex(x=>roll<x)
  let pool=ITEMS.filter(item=>item.group===group&&item.rarity===rarity)
  if(!pool.length)pool=ITEMS.filter(item=>item.rarity===rarity&&(kind==='contract'?item.group===6:item.group!==7))
  if(!pool.length)pool=ITEMS.filter(item=>item.group===group)
  return rng.pick(pool)
}
export function loot(rng:Rng,kind:CacheKind,zone:Zone,robot?:BotKind){
  const bag:Bag=[]
  if(kind==='drop')return bag
  const count=kind==='salvage'?(robot==='prime'?3:robot==='warden'?2:1):kind==='signal'?3:rng.int(2,4)
  for(let n=0;n<count;n++){
    const table=kind==='salvage'&&robot==='prime'?'rare':kind
    const item=rollItem(rng,table,zone)
    put(bag,item.id,item.rarity<2&&rng.chance(.35)?2:1)
  }
  if(robot==='prime')put(bag,'beacon',1)
  sortBag(bag)
  if(kind==='signal'){
    // The task key always fits first when taking all from a nearly full hold.
    const i=bag.findIndex(s=>s.id==='beacon')
    if(i>=0)bag.splice(i,1)
    bag.unshift({id:'beacon',qty:1})
  }
  return bag
}
export function unseal(box:Cache,efficient:boolean,rng:Rng) {
  if(!box.opened&&box.kind!=='drop'&&efficient){
    put(box.bag,rng.pick(['bolt','copper','scrap','wire']),1)
  }
  box.opened=true;box.discovered=true
}
