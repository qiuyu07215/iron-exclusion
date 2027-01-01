import { DISTRICTS, type Zone, type District } from '../config/map'
import {FIELD_MODULES,statsFor,type Fitting,type Hull,type Slot} from '../config/vehicles'
import {mountedSamples,planSwap} from '../vehicle/fitting'
import { RUN } from '../config/rules'
import {dist2, Rng, type Point} from '../core/math'
import type {Axes} from '../core/input'
import {Evac,type Outcome} from '../extraction/evac'
import {copyBag,moveAll,transfer,quantity,put,type Bag} from '../inventory/bag'
import {unseal,loot,type Cache} from '../inventory/loot'
import {districtAt} from '../world/terrain'
import {populate, plan, type Plan} from '../world/sortie'
import {arrival,flyOver,landCache,FLIGHT,type Airlift} from '../world/airlift'
import {Combat, pilot, type Pilot} from './combat'
import {Navigation} from '../ai/navigation'
import type {Layout} from '../world/layout'
import {echoContact} from './contacts'
import type {Robot} from '../ai/brain'

export interface Launch {seed:number;hull:Hull;fit:Fitting;hp:number;kits:number;available?:string[]}
export interface Marker extends Point {name:string}
export interface Debrief {
  seed:number;hull:Hull;outcome:Outcome;time:number;hp:number;bag:Bag;visited:Zone[];kills:number;scored:number
  finalFit?:Fitting;usedModules?:string[]
  opened:number;event:boolean;elites:number;kits:number;port:string;distance:number;scans:number;repairs:number
}
export interface Snapshot {
  launch:Launch;elapsed:number;distance:number;pilot:Pilot;bots:Robot[];boxes:Cache[];bag:Bag;marker?:Marker;fit?:Fitting
  visited:Zone[];opened:number;scans:number;repairs:number;kills:number;scored:number;progress:number
  legacyDuration?:boolean;planning?:number;surveyed?:Zone[];usedModules?:string[]
  felled?:number[]
  pulse:Combat['pool'];rng:number;goods:number;airlift?:Airlift
}
export class Raid{
  readonly spec:Plan
  readonly combat:Combat
  readonly evac:Evac
  readonly p:Pilot
  readonly boxes:Cache[]
  readonly signal:Cache
  readonly bag:Bag=[]
  readonly licensed:string[]
  readonly arrivalTime:number
  airlift?:Airlift
  fit:Fitting
  private readonly goods:Rng
  private travel=0
  visited:Zone[]=[]
  elapsed=0
  legacyDuration=false
  planning=0
  surveyed:Zone[]=[]
  usedModules=new Set<string>()
  opened=0
  scans=0
  repairs=0
  marker?:Marker
  result?:Debrief
  nearby?:Cache
  zone:Zone='entry'
  notice:string[]=[]
  constructor(readonly launch:Launch,readonly layout:Layout,nav=new Navigation(layout.index)){
    this.spec=plan(launch.seed)
    this.arrivalTime=arrival(launch.seed)
    const {boxes,bots,event}=populate(layout,this.spec)
    this.signal=event;this.boxes=boxes
    this.fit={...launch.fit}
    for(const id of Object.values(this.fit))this.usedModules.add(id)
    this.licensed=[...new Set([...(launch.available??[]),...Object.values(launch.fit)])]
    this.p=pilot(launch.hull,launch.fit,launch.hp,launch.kits)
    this.combat=new Combat(this.p,bots,nav.fork(),new Rng(launch.seed).fork(448))
    this.goods=new Rng(launch.seed).fork(465)
    this.evac=new Evac(this.spec.ports)
  }
  get interactRadius(){
    if(this.p.scan>0&&this.p.stats.remoteReach)return this.p.stats.remoteReach
    return RUN.interactRadius+(this.p.stats.magnet??0)
  }
  get mounted(){return mountedSamples(this.fit,this.licensed)}
  swap(slot:Slot,id?:string){
    if(this.result)return {ok:false,message:'任务已结束'}
    const tx=planSwap(this.p.hull,this.fit,this.licensed,this.bag,slot,id)
    if(!tx.ok)return tx
    this.bag.splice(0,this.bag.length,...tx.bag)
    this.fit=tx.next
    if(id&&this.licensed.includes(id))this.usedModules.add(id)
    const p=this.p
    p.stats=statsFor(p.hull,this.fit)
    // Capacity can change. Installing a part must never refill resources or end cooldowns.
    p.energy=Math.min(p.energy,p.stats.energy)
    p.shield=Math.min(p.shield,p.stats.shield)
    if(this.nearby&&dist2(this.nearby,p)>this.interactRadius**2)this.nearby=undefined
    return {ok:true,message:tx.message}
  }
  get spent(){return this.elapsed+this.planning}
  get remaining(){return Math.max(0,(this.legacyDuration?720:RUN.duration)-this.spent)}
  // World time stays frozen, including flight events, cooldowns and extraction progress.
  planFor(dt:number){
    if(this.result)return
    this.planning+=Math.min(this.remaining,Math.max(0,dt))
    if(this.remaining<=1e-7)this.finish('timeout')
  }
  knowsRisk(d:District){return this.visited.includes(d.id)||this.surveyed.includes(d.id)}
  adjacent(d:District){
    return this.knowsRisk(d)||dist2(this.p,d)<350**2||
      DISTRICTS.some(v=>this.visited.includes(v.id)&&dist2(v,d)<470**2)
  }
  get signalTarget(){
    return this.signal.discovered?this.signal:this.spec.district
  }
  get echoes(){
    const p=this.p,range=p.scan?p.stats.scan:p.stats.passive
    if(!range)return ''
    const contacts=new Map<string,{d:number;point:Point}>()
    function add(kind:string,point:Point){
      const d=Math.sqrt(dist2(p,point))
      if(d<(contacts.get(kind)?.d??Infinity))contacts.set(kind,{d,point})
    }
    for(const b of this.boxes)if(!b.discovered&&b.bag.length&&dist2(p,b)<=range**2)add('物资',b)
    if(p.scan)for(const b of this.combat.bots)if(echoContact(p,b))add('机械',b)
    return [...contacts].map(([kind,{d,point}])=>{
      const sector=Math.round(Math.atan2(point.x-p.x,p.z-point.z)*4/Math.PI)
      const dir=['北','东北','东','东南','南','西南','西','西北'][(sector+8)%8]
      const lo=Math.floor(d/30)*30
      return kind+' '+dir+' '+lo+'–'+(lo+30)+' m'
    }).join('　')||(p.scan?'未发现新信号':'')
  }
  get signalAcquired(){return this.signal.opened&&quantity(this.signal.bag,'beacon')===0&&quantity(this.bag,'beacon')>0}
  get first(){return this.boxes[0]}
  get meters(){return this.travel}
  get nearest(){return this.evac.nearest(this.p)}
  get markedArea(){
    const m=this.marker
    return m?DISTRICTS.find(d=>this.adjacent(d)&&dist2(d,m)<.01):undefined
  }
  get markedDistrict(){
    const area=this.markedArea
    return area&&this.visited.includes(area.id)?area:undefined
  }
  get activeHint():Marker{
    if(this.marker)return this.marker
    if(!this.first.opened&&!this.bag.length)return {x:this.first.x,z:this.first.z,name:'入区补给'}
    return this.nearest
  }
  step(input:Axes,dt:number){
    if(this.result)return
    this.elapsed+=dt
    const last=this.p.travel
    this.combat.step(input,dt)
    if(this.elapsed>=this.arrivalTime&&this.elapsed-dt<this.arrivalTime&&!this.airlift){
      const flight=this.airlift=flyOver(this.spec.seed,this.layout,this.boxes,this.p,input.yaw)
      if(flight){
        this.notice.push('空中传来引擎声　·　货运飞艇正在经过')
        this.combat.airCue('flyby',flight,flight.altitude)
      }
    }
    const flight=this.airlift
    if(flight&&flight.boxId===undefined&&this.elapsed>=flight.start+FLIGHT.land){
      const cache=landCache(this.spec.seed,flight,this.boxes.length)
      this.boxes.push(cache)
      flight.boxId=cache.id
      this.combat.disturb(cache)
      this.combat.airCue('touchdown',flight,flight.floor)
    }
    this.travel+=Math.abs(this.p.travel-last)
    for(const b of this.combat.fallen.splice(0)){
      const bag=loot(this.goods,'salvage',districtAt(b),b.kind)
      if(b.kind==='prime'||this.goods.chance(b.kind==='warden'?.34:.14))
        bag.unshift({id:this.goods.pick(FIELD_MODULES).id,qty:1})
      this.boxes.push({id:this.boxes.length,x:b.x,z:b.z,kind:'salvage',zone:districtAt(b),bag,opened:false,discovered:true})
    }
    const zone=this.zone=districtAt(this.p)
    if(zone!=='entry'&&zone!=='road'&&!this.visited.includes(zone)){
      this.visited.push(zone)
      this.notice.push('已探索　'+DISTRICTS.find(d=>d.id===zone)?.name)
    }
    if(this.marker&&dist2(this.p,this.marker)<RUN.markerRadius**2){
      this.marker=undefined;this.notice.push('已抵达标记点')
    }
    for(const d of DISTRICTS){
      if(!this.knowsRisk(d)&&dist2(d,this.p)<(d.r+(this.p.scan?this.p.stats.scan:25))**2)this.surveyed.push(d.id)
    }
    let closest=Infinity
    this.nearby=undefined
    for(const box of this.boxes){
      const d=dist2(box,this.p)
      if(!box.discovered&&d<RUN.viewCacheRadius**2&&this.combat.nav.index.clear(this.p,box,.2))box.discovered=true
      if(!box.bag.length||d>this.interactRadius**2||d>=closest)continue
      if(!this.combat.nav.index.clear(this.p,box,.2))continue
      closest=d;this.nearby=box
    }
    const outcome=this.evac.step(this.p,this.p.hp,this.remaining,dt)
    if(outcome)this.finish(outcome)
  }
  open(){
    const box=this.nearby
    if(!box||this.result)return
    if(!box.opened&&box.kind!=='drop'){
      this.opened++
      this.combat.disturb(box)
    }
    if(box===this.signal&&!box.opened){
      switch(this.spec.event.key){
        case 'radio':
          for(const candidate of this.boxes)if(candidate.kind==='rare')candidate.discovered=true
          this.notice.push('信号已解码　·　稀有物资舱已标入地图')
          break
        case 'arc':
          this.p.energy=this.p.stats.energy;this.p.shield=this.p.stats.shield;this.p.recharge=0
          this.notice.push('电弧已吸收　·　护盾和能量已补满')
          break
        case 'cargo':this.notice.push('失联货舱　·　额外物资已解封');break
      }
    }
    unseal(box,this.p.stats.efficiency>1,this.goods)
    return box
  }
  takeAll(box:Cache){
    if(this.result||box!==this.nearby||!box.opened)return 0
    return moveAll(box.bag,this.bag,this.p.stats.cargo)
  }
  move(box:Cache|undefined,fromBag:boolean,id:string,n:number){
    if(this.result)return 0
    if(box&&(box!==this.nearby||!box.opened))return 0
    if(!fromBag)return box?transfer(box.bag,this.bag,id,n,this.p.stats.cargo):0
    if(!quantity(this.bag,id))return 0
    if(!box){
      box=this.boxes.find(b=>b.kind==='drop'&&dist2(b,this.p)<3**2)
      if(!box){
        box={id:this.boxes.length,x:this.p.x,z:this.p.z,kind:'drop',zone:this.zone,bag:[],opened:true,discovered:true}
        this.boxes.push(box)
      }
    }
    return transfer(this.bag,box.bag,id,n)
  }
  scan(){if(this.combat.scan()){this.scans++;return true}return false}
  repair(){if(this.combat.repair()){this.repairs++;return true}return false}
  finish(outcome:Outcome):Debrief{
    if(this.result)return this.result
    const bag=copyBag(this.bag)
    for(const id of this.mounted)put(bag,id,1)
    this.result={seed:this.spec.seed,hull:this.p.hull,outcome,time:this.spent,usedModules:[...this.usedModules],hp:Math.ceil(this.p.hp),bag,finalFit:{...this.fit},
      visited:[...this.visited],kills:this.combat.kills,scored:this.combat.scored,opened:this.opened,
      event:this.signalAcquired,elites:this.combat.bots.filter(b=>b.state==='offline'&&b.kind==='prime').length,
      kits:this.p.kits,port:this.evac.current?.name||'',distance:this.travel,scans:this.scans,repairs:this.repairs}
    return this.result
  }
  snapshot():Snapshot{
    return structuredClone({launch:this.launch,fit:this.fit,elapsed:this.elapsed,legacyDuration:this.legacyDuration,planning:this.planning,surveyed:this.surveyed,usedModules:[...this.usedModules],distance:this.travel,pilot:this.p,bots:this.combat.bots,boxes:this.boxes,bag:this.bag,
      marker:this.marker,visited:this.visited,opened:this.opened,scans:this.scans,repairs:this.repairs,kills:this.combat.kills,scored:this.combat.scored,
      felled:[...this.combat.nav.index.felled],progress:this.evac.progress,pulse:this.combat.pool,rng:this.combat.rng.state,goods:this.goods.state,
      ...(this.airlift?{airlift:this.airlift}:{})})
  }
  static restore(data:Snapshot,layout:Layout,nav?:Navigation){
    const s=structuredClone(data)
    const raid=new Raid(s.launch,layout,nav)
    for(const id of s.felled??[])if(layout.props[id]?.treeId===id)raid.combat.nav.index.felled.add(id)
    raid.airlift=s.airlift
    raid.fit={...(s.fit??s.launch.fit)}
    Object.assign(raid.p,s.pilot,{stats:statsFor(s.launch.hull,raid.fit)})
    raid.bag.push(...s.bag)
    for(let i=0;i<s.boxes.length;i++){
      if(i<raid.boxes.length)Object.assign(raid.boxes[i],s.boxes[i])
      else raid.boxes.push(s.boxes[i])
    }
    raid.combat.bots.splice(0,Infinity,...s.bots)
    raid.combat.pool.splice(0,Infinity,...s.pulse)
    raid.legacyDuration=!!s.legacyDuration
    raid.planning=s.planning??0;raid.surveyed=s.surveyed??[]
    for(const id of s.usedModules??Object.values(raid.fit))if(raid.licensed.includes(id))raid.usedModules.add(id)
    raid.elapsed=s.elapsed;raid.travel=s.distance;raid.marker=s.marker
    raid.visited=s.visited;raid.opened=s.opened;raid.scans=s.scans;raid.repairs=s.repairs
    raid.combat.kills=s.kills;raid.combat.scored=s.scored
    raid.combat.rng.restore(s.rng);raid.goods.restore(s.goods)
    raid.evac.step(raid.p,raid.p.hp,raid.remaining,0)
    if(raid.evac.current)raid.evac.progress=s.progress
    raid.zone=districtAt(raid.p)
    return raid
  }
}
