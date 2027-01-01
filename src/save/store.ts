import {settingsOf,type Settings} from '../config/settings'
import {HULLS, SLOTS, VEHICLES, MODULE_BY_ID, FIELD_MODULES, statsFor, type Hull,type Fitting} from '../config/vehicles'
import {DISTRICTS,PORTS, HALF} from '../config/map'
import {ROBOTS} from '../config/bots'
import {RUN} from '../config/rules'
import {cleanBag, volume, type Bag} from '../inventory/bag'
import {INITIAL_CONTAINERS,INITIAL_ROBOTS,SIGNAL_INDEX} from '../world/sortie'
import {arrival,FLIGHT} from '../world/airlift'
import {CACHE_NAMES} from '../inventory/loot'
import {CONTRACTS} from '../progression/contracts'
import {fresh,type Profile,type Report} from '../progression/profile'
import {clamp} from '../core/math'
import type { Snapshot } from '../gameplay/raid'
import { OUTCOME_NAME } from '../extraction/evac'

export const VERSION=4
export const SAVE_KEY='iron-exclusion.career'
export const BACKUP_KEY=SAVE_KEY+'.previous'
export const PREFS_KEY='iron-exclusion.settings'
export interface RecordData {profile:Profile;snapshot?:Snapshot}
type StorageLike=Pick<Storage,'getItem'|'setItem'>
const zones=DISTRICTS.map(d=>d.id)
const knownTasks=CONTRACTS.map(c=>c.id)
const exits=PORTS.map(p=>String(p.name))
const validHull=(h:unknown):h is Hull=>HULLS.includes(h as Hull)
const num=(x:unknown,fallback=0,max=1e10)=>typeof x==='number'&&Number.isFinite(x)?clamp(Math.floor(x),0,max):fallback
function subset<T extends string>(src:unknown,allowed:readonly T[]):T[] {
  if(!Array.isArray(src))return []
  return [...new Set(src.filter((a):a is T=>allowed.includes(a)))]
}
function safeFit(raw:Fitting|undefined,mods:string[]) {
  const fit:Fitting={}
  for(const slot of SLOTS){
    const id=raw?.[slot]
    if(id&&mods.includes(id)&&MODULE_BY_ID.get(id)?.slot===slot)fit[slot]=id
  }
  return fit
}
function safeReport(src:Report):Report|undefined{
  if(!src||!validHull(src.hull)||!Object.hasOwn(OUTCOME_NAME,src.outcome))return
  return {
    seed:num(src.seed),hull:src.hull,outcome:src.outcome,bag:cleanBag(src.bag),time:num(src.time),hp:num(src.hp),
    credits:num(src.credits),xp:num(src.xp),levelBefore:num(src.levelBefore,1),levelAfter:num(src.levelAfter,1),
    opened:num(src.opened),kills:num(src.kills),elites:num(src.elites),distance:num(src.distance),scored:num(src.scored),
    scans:num(src.scans),repairs:num(src.repairs),kits:num(src.kits),restored:num(src.restored),rescued:!!src.rescued,
    visited:subset(src.visited,zones),tasks:subset(src.tasks,knownTasks),event:!!src.event,port:exits.includes(src.port)?src.port:'',
    damagedModule:src.damagedModule&&MODULE_BY_ID.has(src.damagedModule)?src.damagedModule:undefined,
    blueprints:subset(src.blueprints,FIELD_MODULES.map(m=>m.id)),finalFit:safeFit(src.finalFit,[...MODULE_BY_ID.keys()])
  }
}
function normalize(raw:Profile):Profile{
  const p=fresh()
  p.credits=num(raw.credits,p.credits);p.xp=num(raw.xp)
  p.unlocked=[...new Set([...p.unlocked,...subset(raw.unlocked,HULLS)])]
  if(p.unlocked.includes(raw.selected))p.selected=raw.selected
  p.modules=subset(raw.modules,[...MODULE_BY_ID.keys()])
  p.damaged=subset(raw.damaged,p.modules)
  p.spares=num(raw.spares,0,RUN.maxKits-RUN.starterKits)
  p.tasks=subset(raw.tasks,knownTasks)
  for(const h of HULLS){
    const max=VEHICLES[h].stats.hp
    p.hp[h]=Math.max(1,num(raw.hp?.[h],max,max))
    p.fit[h]=safeFit(raw.fit?.[h],p.modules.filter(id=>!p.damaged.includes(id)))
  }
  p.stock=cleanBag(raw.stock)
  if(raw.totals){
    const t=raw.totals
    for(const k of Object.keys(p.totals) as (keyof typeof t)[]){
      if(k==='regions'){p.totals.regions=subset(t.regions,zones);continue}
      if(k==='ports'){p.totals.ports=subset(t.ports,exits);continue}
      if(k==='equipped'){p.totals.equipped=subset(t.equipped,p.modules);continue}
      p.totals[k]=num(t[k])
    }
  }
  if(raw.last)p.last=safeReport(raw.last)
  return p
}
function checksum(s:string){
  let h=0x811c9dc5
  for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),0x01000193)
  return (h>>>0).toString(16)
}
export function encodeSave(data:RecordData){
  const payload=JSON.stringify(data)
  return JSON.stringify({version:VERSION,checksum:checksum(payload),payload})
}
function validSnapshot(s:Snapshot,p:Profile):boolean{
  const point=(v:{x:number;z:number})=>v&&Number.isFinite(v.x)&&Number.isFinite(v.z)&&Math.abs(v.x)<=HALF+20&&Math.abs(v.z)<=HALF+20
  const bag=(b:Bag)=>Array.isArray(b)&&cleanBag(b).length===b.length
  const finite=(v:object,keys:string)=>keys.split(' ').every(k=>{
    const n=(v as Record<string,unknown>)[k]
    return typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1e10
  })
  if(!s||!s.launch||!s.pilot||!point(s.pilot)||s.pilot.hp<=0||!Number.isFinite(s.pilot.hp)||
    !Number.isFinite(s.elapsed)||s.elapsed<0||s.elapsed>=720||
    !Number.isInteger(s.launch.seed)||s.launch.seed<0||s.launch.seed>0xffffffff||
    s.launch.hull!==p.selected||s.pilot.hull!==p.selected||!bag(s.bag)||
    !Array.isArray(s.boxes)||s.boxes.length<INITIAL_CONTAINERS||s.boxes.length>4096||
    !Array.isArray(s.bots)||s.bots.length!==INITIAL_ROBOTS||
    (s.felled!==undefined&&(!Array.isArray(s.felled)||s.felled.length>10000||!s.felled.every(Number.isSafeInteger)))||
    !Array.isArray(s.pulse)||s.pulse.length!==RUN.pulsePool||!Array.isArray(s.visited))return false
  // Pre-countdown v4 saves keep their original time budget for this sortie only.
  const migrating=s.planning===undefined
  s.legacyDuration=migrating||s.legacyDuration===true
  if(s.planning===undefined)s.planning=0
  if(!Number.isFinite(s.planning)||s.planning<0||s.elapsed+s.planning>=(s.legacyDuration?720:RUN.duration))return false
  s.surveyed=subset(s.surveyed,zones)
  s.launch.available=p.modules.filter(id=>!p.damaged.includes(id))
  s.usedModules=subset(s.usedModules,s.launch.available)
  const fit=safeFit(s.fit??s.launch.fit,[...s.launch.available,...FIELD_MODULES.map(m=>m.id)])
  s.fit=fit
  const stats=statsFor(p.selected,fit)
  if(migrating&&fit.cell==='c1'&&s.pilot.energy<=stats.energy+44)s.pilot.energy=Math.min(s.pilot.energy,stats.energy)
  if(migrating&&s.boxes[SIGNAL_INDEX]&&!s.boxes[SIGNAL_INDEX].opened)s.boxes[SIGNAL_INDEX].discovered=false
  if(!finite(s,'progress distance opened scans repairs kills scored rng goods')||
     s.progress<0||s.progress>RUN.extractSeconds||s.kills<0||s.kills>s.bots.length||
     !finite(s.launch,'hp kits')||!finite(s.pilot,'yaw upper velocity spin travel steerTravel y pitch roll bob bump energy shield kits pulse recharge reflect jam hurt ping scan repair kick target barrier phaseDelay impactAngle hitConfirm lastHit')||
     s.pilot.hp>stats.hp||s.pilot.energy<0||s.pilot.energy>stats.energy||s.pilot.shield<0||s.pilot.shield>stats.shield||
     !Number.isInteger(s.pilot.kits)||s.pilot.kits<0||s.pilot.kits>RUN.maxKits||volume(s.bag)>stats.cargo)return false
  if(!s.boxes.every((b,i)=>point(b)&&b.id===i&&Object.hasOwn(CACHE_NAMES,b.kind)&&bag(b.bag)&&
    typeof b.opened==='boolean'&&typeof b.discovered==='boolean'&&[...zones,'entry','road'].includes(b.zone)))return false
  if(s.boxes[SIGNAL_INDEX]?.kind!=='signal')return false
  if(s.airlift!==undefined){
    const f=s.airlift
    if(!point(f)||!finite(f,'floor altitude yaw start')||f.start!==arrival(s.launch.seed)||s.elapsed<f.start)return false
    if(f.boxId===undefined){
      if(s.elapsed>=f.start+FLIGHT.land)return false
    }else{
      const c=s.boxes[f.boxId]
      if(!Number.isInteger(f.boxId)||f.boxId<INITIAL_CONTAINERS||s.elapsed<f.start+FLIGHT.land||
         !c||c.kind!=='rare'||c.x!==f.x||c.z!==f.z)return false
    }
  }
  if(!s.bots.every((b,i)=>point(b)&&b.id===i&&ROBOTS.includes(b.kind)&&point(b.home)&&point(b.goal)&&point(b.anchor)&&
    finite(b,'age hp shield yaw cooldown boost lost wait jam repath impact lockTime linger tries')&&
    Array.isArray(b.path)&&b.path.every(point)&&['sleep','waking','idle','patrol','alert','chase','attack','return','offline'].includes(b.state)))return false
  if(!s.pulse.every(a=>a&&(a.piercing===undefined||typeof a.piercing==='boolean')&&typeof a.active==='boolean'&&finite(a,'life owner x y z vx vy vz power')&&
    Math.abs(a.vx)<=RUN.pulseSpeed+1&&Math.abs(a.vz)<=RUN.pulseSpeed+1))return false
  if(s.marker)s.marker=point(s.marker)?{x:s.marker.x,z:s.marker.z,name:'导航标记'}:undefined
  s.launch.fit={...p.fit[p.selected]}
  s.visited=subset(s.visited,zones)
  return true
}
export function decodeSave(text:string|null):RecordData|undefined{
  if(!text)return
  try{
    const parsed=JSON.parse(text)
    if(!parsed||typeof parsed!=='object')return
    if(parsed.version===1){
      const legacy=parsed.player||parsed.profile||parsed
      if(typeof legacy.credits!=='number'&&typeof legacy.money!=='number')return
      const stock=legacy.warehouse??legacy.stock
      const bag=Array.isArray(stock)?stock:Object.entries(stock||{}).map(([id,qty])=>({id,qty}))
      return {profile:normalize({...legacy,credits:legacy.credits??legacy.money,selected:legacy.selected??legacy.hull,stock:bag})}
    }
    if(parsed.version===2&&typeof parsed.profile?.credits==='number')return {profile:normalize(parsed.profile)}
    if((parsed.version!==VERSION&&parsed.version!==3)||typeof parsed.payload!=='string'||parsed.checksum!==checksum(parsed.payload))return
    const data=JSON.parse(parsed.payload)
    if(!data.profile||typeof data.profile.credits!=='number')return
    const profile=normalize(data.profile)
    let snapshot:Snapshot|undefined
    if(parsed.version===VERSION&&data.snapshot&&data.profile.active?.seed===data.snapshot.launch?.seed&&validSnapshot(data.snapshot,profile)){
      snapshot=data.snapshot;profile.active=snapshot!.launch
    }
    return {profile,snapshot}
  }catch{return}
}

export class SaveStore {
  status:'ready'|'backup'|'unavailable'|'damaged'|'newer'|'recovered'='ready'
  private lastGood?:string
  private storage?:StorageLike
  constructor(storage?:StorageLike){
    try {this.storage=storage??window.localStorage}
    catch{this.status='unavailable'}
  }
  read():RecordData|undefined{
    try {
      if(!this.storage)return
      const raw=this.storage.getItem(SAVE_KEY)
      const data=decodeSave(raw)
      if(data&&raw){
        this.lastGood=raw
        const envelope=JSON.parse(raw)
        if(envelope.version>=3&&!data.snapshot&&JSON.parse(envelope.payload).profile.active)this.status='recovered'
        return data
      }
      if(raw){
        try{if(JSON.parse(raw).version>VERSION){this.status='newer';return}}catch{/* try the backup */}
      }
      const secondary=this.storage.getItem(BACKUP_KEY),backup=decodeSave(secondary)
      if(backup&&secondary){this.lastGood=secondary;this.status='backup';return backup}
      if(raw||secondary)this.status='damaged'
    }catch{this.status='unavailable'}
  }
  write(data:RecordData,reset=false){
    if(!this.storage||this.status==='newer'&&!reset)return false
    try{
      const raw=encodeSave(data)
      if(raw===this.lastGood&&this.status==='ready')return true
      if(this.lastGood&&!reset){
        try{this.storage.setItem(BACKUP_KEY,this.lastGood)}catch{/* Prefer the primary copy. */}
      }
      this.storage.setItem(SAVE_KEY,raw)
      if(reset){
        try{this.storage.setItem(BACKUP_KEY,raw)}catch{/* primary was persisted */}
      }
      this.lastGood=raw;this.status='ready'
      return true
    }catch{this.status='unavailable';return false}
  }
  prefs():Settings {
    try{return settingsOf(JSON.parse(this.storage?.getItem(PREFS_KEY)||'{}'))}
    catch{return settingsOf()}
  }
  setPrefs(prefs:Settings){
    try{this.storage?.setItem(PREFS_KEY,JSON.stringify(settingsOf(prefs)))}
    catch{this.status='unavailable'}
  }
}
