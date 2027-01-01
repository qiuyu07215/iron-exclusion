import { DISTRICTS, ENTRY, HALF, PORTS, SPAWN, WEATHER, type District, type Port, type Weather, type Zone } from '../config/map'
import { RUN } from '../config/rules'
import { FIELD_MODULES } from '../config/vehicles'
import { dist2, offset, Rng, TAU, type Point } from '../core/math'
import { surface } from './terrain'
import type { Layout } from './layout'
import { loot,rollCacheKind,type Cache,type CacheKind } from '../inventory/loot'
import { put } from '../inventory/bag'
import { robot, type Robot } from '../ai/brain'
import {BRAIN, type BotKind} from '../config/bots'

export const INTRO_SEED=716042
export const ENCOUNTERS=[
  {name:'断续电波',key:'radio',hint:'开启信号舱可标记全区稀有物资舱。带回信标密钥。',bonus:'log'},
  {name:'电弧风暴',key:'arc',hint:'开启信号舱可补满护盾和能量。带回信标密钥。',bonus:'flux'},
  {name:'坠落货舱',key:'cargo',hint:'信号舱内有额外的稀有货物。带回信标密钥。',bonus:'servo'}
] as const
export interface Plan{
  seed:number;weather:Weather;ports:Port[];district:District;event:typeof ENCOUNTERS[number]
}
export function plan(seed:number):Plan{
  const rng=new Rng(seed).fork(9304)
  const intro=seed===INTRO_SEED
  const ports:Port[]=rng.shuffle(PORTS.slice(1)).slice(0,2)
  if(intro||rng.chance(.55))ports.unshift(PORTS[0])
  else if(rng.chance(.56))ports.push(rng.pick(PORTS.slice(1).filter(p=>!ports.includes(p))))
  // Keep the original event/weather stream for saved seeds. Replace the spawn-side exit separately.
  const closed=PORTS.reduce((a,b)=>dist2(a,SPAWN)<dist2(b,SPAWN)?a:b)
  const index=ports.indexOf(closed)
  if(index>=0)ports[index]=new Rng(seed).fork(149).pick(PORTS.filter(p=>p!==closed&&!ports.includes(p)))
  return {seed,ports,weather:intro?'clear':rng.pick(WEATHER),event:rng.pick(ENCOUNTERS),district:intro?DISTRICTS[1]:rng.pick(DISTRICTS)}
}
const regionTypes:Record<Zone,BotKind[]>={
  mill:['patrol','dart','warden','link','patrol'],
  yard:['patrol','patrol','dart'],power:['link','warden','dart','patrol','patrol'],
  lab:['prime','link','dart','patrol','warden','link','dart'],
  wood:['patrol','dart','patrol','link'],town:['patrol','dart','warden','patrol'],
  quarry:['warden','prime','patrol','link','dart','warden','patrol'],
  array:['prime','link','patrol','dart','patrol','link','dart'],
  breaker:['warden','dart','link','patrol','patrol'],
  farm:['patrol','link','patrol','dart'],
  road:['patrol'],entry:['patrol']
}
const outpostModules:Partial<Record<Zone,string>>={quarry:'magnet',array:'firefly',breaker:'tide',farm:'phase'}
export const SIGNAL_INDEX=4
export const INITIAL_CONTAINERS=SIGNAL_INDEX+1+DISTRICTS.reduce((a,d)=>a+d.crates,0)+RUN.extraContainers
export const INITIAL_ROBOTS=1+DISTRICTS.reduce((a,d)=>a+d.bots,0)+RUN.bonusBots+RUN.roadBots
export function populate(layout:Layout,spec:Plan) {
  const rng=new Rng(spec.seed),locations=rng.fork(811),goods=rng.fork(729),spawns=rng.fork(150)
  const boxes:Cache[]=[],bots:Robot[]=[]
  const used:Point[]=[SPAWN,...PORTS]
  const place=(x:number,z:number,zone:Zone,kind:CacheKind)=>{
    const box:Cache={id:boxes.length,x,z,kind,zone,bag:loot(goods,kind,zone),opened:false,discovered:false}
    boxes.push(box);used.push(box)
    return box
  }
  const surprises=rng.fork(1621)
  const addBot=(at:Point,kind:BotKind,asleep=false)=>{
    const b=robot(kind,at,bots.length,spawns)
    if(asleep){
      b.state='sleep'
      b.wait=surprises.range(BRAIN.wakeMin,BRAIN.wakeMax)
    }
    bots.push(b);used.push(b)
  }
  function free(x:number,z:number,min:number){
    if(layout.index.blocked(x,z,3.84)||surface(x,z)==='water'||dist2(SPAWN,{x,z})<54**2||
      PORTS.some(p=>dist2(p,{x,z})<24**2))return false
    return !used.some(p=>dist2(p,{x,z})<min*min)
  }
  function site(r:Rng,center:Point,lo:number,hi:number,min:number){
    for(let i=0;i<460;i++){
      const p=offset(center,r.range(0,TAU),r.range(lo,hi))
      if(free(p.x,p.z,min))return p
    }
    // Deterministic expanding search for crowded districts.
    for(let ring=1;ring<165;ring+=4)for(let j=0;j<32;j++){
      const p=offset(center,j*TAU/32,ring)
      if(free(p.x,p.z,7))return p
    }
    throw new Error('No usable site near '+center.x+','+center.z)
  }
  const first=place(ENTRY.x,ENTRY.z,'entry','supply')
  first.bag=[{id:'tag',qty:1},{id:'copper',qty:2},{id:'cell',qty:1},{id:'bolt',qty:2}]
  first.discovered=true
  place(-19,290,'entry','industrial')
  const wreck=place(5.12,268,'entry','wreck')
  const experiments=rng.fork(793)
  if(spec.seed===INTRO_SEED||experiments.chance(.23))
    wreck.bag.unshift({id:spec.seed===INTRO_SEED?'dynamo':experiments.pick(FIELD_MODULES).id,qty:1})
  place(-25,348,'entry','supply')
  const signalSite=site(locations,spec.district,8,41,14)
  const event=place(signalSite.x,signalSite.z,spec.district.id,'signal')

  put(event.bag,spec.event.bonus,1)
  if(spec.event.key==='cargo'){
    // Keep event bonuses on a separate stream so they cannot move ordinary loot.
    const cargo=loot(rng.fork(305),'rare',spec.district.id)
    for(const s of cargo.slice(0,2))if(s.id!=='beacon')put(event.bag,s.id,s.qty)
  }
  const samples=experiments.shuffle(FIELD_MODULES)
  for(const district of DISTRICTS){
    for(let i=0;i<district.crates;i++){
      const pt=site(locations,district,10,district.r*.945,11)
      const kind:CacheKind=i===0?'rare':i===1?'contract':rollCacheKind(district.id,goods)
      const box=place(pt.x,pt.z,district.id,kind)
      const local=outpostModules[district.id]
      if(i===0&&local)box.bag.unshift({id:local,qty:1})
      else if((i===0&&samples.length)||(kind==='rare'&&experiments.chance(.32))){
        const part=samples.pop()??experiments.pick(FIELD_MODULES)
        box.bag.unshift({id:part.id,qty:1})
      }
    }
  }
  for(let i=0;i<RUN.extraContainers;i++){
    // Populate the connecting roads as well as the dense districts.
    const angle=(i+.5)*TAU/RUN.extraContainers
    const center=offset({x:0,z:0},angle,locations.range(265,HALF-110))
    const pt=site(locations,center,0,87,17)
    place(pt.x,pt.z,'road',rollCacheKind('road',goods))
  }
  addBot({x:0,z:spawns.range(225,241)},'patrol')
  for(const d of DISTRICTS)for(let i=0;i<d.bots;i++){
    const asleep=i>0&&i>=d.bots-2&&surprises.chance(.35+.11*d.risk)
    const pt=asleep?site(surprises,surprises.pick(boxes.filter(c=>c.zone===d.id)),9,21,9):site(spawns,d,7,d.r*.88,11)
    addBot(pt,regionTypes[d.id][i%regionTypes[d.id].length],asleep)
  }
  for(let i=0;i<RUN.bonusBots;i++){
    const pt=site(spawns,event,11,36,9)
    addBot(pt,i===1&&spec.district.risk>1?'warden':'patrol')
  }
  const roads=surprises.shuffle(boxes.filter(c=>c.zone==='road'&&Math.abs(c.x)>96&&dist2(c,SPAWN)>142**2))
  for(let i=0;i<RUN.roadBots;i++){
    const center=roads[i]??DISTRICTS[(i+5)%DISTRICTS.length]
    const pt=site(surprises,center,10,21,9)
    addBot(pt,surprises.pick(['dart','patrol','patrol','warden'] as const),surprises.chance(.7))
  }
  return {boxes,bots,event}
}
