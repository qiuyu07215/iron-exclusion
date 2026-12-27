import {BOTS, BRAIN} from '../config/bots'
import {RUN,DRIVE} from '../config/rules'
import {statsFor, type Fitting, type Hull, type Stats} from '../config/vehicles'
import {SPAWN} from '../config/map'
import {angleTo, clamp, dist, dist2, Rng, wrapAngle, type Point} from '../core/math'
import type {Axes} from '../core/input'
import {drive, chassis, type Chassis} from '../vehicle/drive'
import {groundY} from '../world/terrain'
import {change, separate, think, type AiHooks, type Robot} from '../ai/brain'
import type {Navigation} from '../ai/navigation'
import {cover,sightSlope} from './aim'
import {recognized} from './contacts'

export interface Pilot extends Chassis {
  hull:Hull;stats:Stats;hp:number;energy:number;shield:number;kits:number
  pulse:number;recharge:number;reflect:number;jam:number;hurt:number;ping:number;scan:number;repair:number
  kick:number;target:number;barrier:number;phaseDelay:number;impactAngle:number;hitConfirm:number;lastHit:number
}
export function pilot(hull:Hull,fit:Fitting,hp:number,kits:number,at:Point=SPAWN):Pilot{
  const stats=statsFor(hull,fit)
  return {...chassis(at),hull,stats,hp:clamp(hp,1,stats.hp),energy:stats.energy,shield:stats.shield,kits,
    pulse:0,recharge:0,reflect:0,jam:0,hurt:0,ping:0,scan:0,repair:0,kick:0,target:-1,barrier:0,phaseDelay:0,
    impactAngle:0,hitConfirm:0,lastHit:0}
}
export type Effect='pierce'|'timber'|'emit'|'red'|'spark'|'phase'|'barrier'|'collapse'|'hurt'|'scan'|'healed'|'alert'|'link'|'full'|'bump'|'empty'|'wake'|'flyby'|'touchdown'
export interface Signal extends Point {y:number;type:Effect;value:number;bot?:Robot;treeId?:number}
interface Pulse extends Point {piercing?:boolean;active:boolean;owner:number;y:number;vx:number;vz:number;vy:number;life:number;power:number}
const poolEntry=():Pulse=>({active:false,owner:-1,x:0,z:0,y:0,vx:0,vz:0,vy:0,life:0,power:0})
const timers=['pulse','reflect','jam','hurt','ping','scan','repair','kick','barrier','phaseDelay','hitConfirm'] as const

export class Combat implements AiHooks {
  readonly pool:Pulse[]=Array.from({length:RUN.pulsePool},poolEntry)
  readonly events:Signal[]=[]
  readonly fallen:Robot[]=[]
  kills=0
  scored=0
  absorbed=0
  constructor(readonly p:Pilot,readonly bots:Robot[],readonly nav:Navigation,readonly rng:Rng) {}
  private event(type:Effect,at:Point,y:number,value=0,bot?:Robot){
    this.events.push({type,x:at.x,z:at.z,y,value,bot})
  }
  drain(){return this.events.splice(0)}
  airCue(type:'flyby'|'touchdown',at:Point,y:number){this.event(type,at,y)}
  alert(b:Robot){this.event('alert',b,groundY(b.x,b.z)+BOTS[b.kind].lift,0,b)}
  wake(b:Robot){
    if(b.state!=='sleep')return
    change(b,'waking')
    b.lost=0
    this.event('wake',b,groundY(b.x,b.z)+.7,0,b)
  }
  disturb(at:Point){
    for(const b of this.bots){
      if(b.state==='sleep'&&dist2(b,at)<BRAIN.wakeOnLoot**2&&this.nav.index.clear(b,at,.15))this.wake(b)
    }
  }
  boost(b:Robot,ally:Robot){this.event('link',b,groundY(b.x,b.z)+BOTS[b.kind].lift,0,ally)}
  private pending=0
  cancelTrigger(){this.pending=0}
  gunSlope(pitch:number,aim?:Robot){
    const p=this.p
    return aim?(groundY(aim.x,aim.z)+BOTS[aim.kind].lift-p.y-RUN.gunHeight)/Math.max(1,dist(p,aim)):
      sightSlope(p,pitch,this.nav.index)
  }
  private nearest(input:Axes){
    const p=this.p
    if(Math.abs(wrapAngle(p.upper-input.yaw))>RUN.aimSweep)return
    let near:Robot|undefined,score=Infinity
    for(const b of this.bots){
      if(!recognized(p,b))continue
      const d=dist(p,b)
      if(d>RUN.pulseSpeed*RUN.pulseLife)continue
      const angle=Math.abs(wrapAngle(input.yaw-angleTo(p,b)))
      const allowance=Math.atan2(BOTS[b.kind].radius,d)
      const assist=input.precision ? .022 : b.kind==='dart' ? .04 : RUN.aimAssist
      const delta=angle/(assist+allowance)
      if(delta>1||delta+d*.002>=score)continue
      const up=Math.atan2(groundY(b.x,b.z)+BOTS[b.kind].lift-p.y-RUN.eyeHeight,d)
      const tilt=Math.abs(input.pitch+up)/(RUN.aimVertical*(input.precision?.42:1)+allowance)
      const cost=delta+d*.002+tilt*.24
      if(tilt>1||cost>=score||!this.nav.index.clear(p,b,.32))continue
      near=b;score=cost
    }
    return near
  }
  private spawn(owner:number,origin:Point,y:number,yaw:number,vy:number,speed:number,power:number,life:number,piercing=false){
    const orb=this.pool.find(a=>!a.active)
    if(!orb)return false
    Object.assign(orb,{piercing,active:true,owner,x:origin.x,z:origin.z,y,vx:Math.sin(yaw)*speed,vz:-Math.cos(yaw)*speed,vy,life,power})
    this.event(owner<0?'emit':'red',origin,y,power)
    return true
  }
  fire(b:Robot) {
    const s=BOTS[b.kind]
    const d=Math.max(1,dist(b,this.p))
    const theta=angleTo(b,this.p)+this.rng.range(-.045,.045)
    const y=groundY(b.x,b.z)+s.lift
    const velocity=RUN.hostileSpeed+(b.kind==='prime'?6:b.kind==='warden'?-2:0)
    this.spawn(b.id,b,y,theta,(this.p.y+1.5-y)*velocity/d,velocity,s.power,RUN.hostileLife)
  }
  private emit(input:Axes,aim?:Robot) {
    const p=this.p
    if(p.recharge>0||p.pulse>0)return
    if(p.energy<RUN.cellCost){this.charge();return}
    const y=p.y+RUN.gunHeight
    const yaw=aim?angleTo(p,aim):p.upper
    const dy=this.gunSlope(input.pitch,aim)
    if(!this.spawn(-1,p,y,yaw,dy*RUN.pulseSpeed,RUN.pulseSpeed,p.stats.power,RUN.pulseLife,input.precision))return
    p.energy-=RUN.cellCost;p.pulse=p.stats.cycle;p.kick=.19;p.jam=RUN.energyWait
    if(p.energy<RUN.cellCost)this.charge()
  }
  charge(){
    const p=this.p
    if(p.recharge>0||p.energy>=p.stats.energy)return false
    this.cancelTrigger()
    p.recharge=p.stats.charge
    this.event('empty',p,p.y+2)
    return true
  }
  scan(){
    const p=this.p
    if(p.ping>0)return false
    p.scan=RUN.scanDuration;p.ping=p.stats.cooldown;p.barrier=RUN.boostDuration
    this.event('scan',p,p.y,p.stats.scan)
    return true
  }
  repair(){
    const p=this.p
    if(p.kits<=0||p.repair>0||p.hp>=p.stats.hp)return false
    p.kits--;p.repair=RUN.repairDelay;p.hp=Math.min(p.stats.hp,p.hp+RUN.restoreHealth)
    this.event('healed',p,p.y+1.4)
    return true
  }
  hitBot(b:Robot,power:number){
    if(b.state==='offline')return
    if(b.state==='sleep')this.wake(b)
    const shield=Math.min(b.shield,power)
    b.shield-=shield
    b.hp=Math.max(0,b.hp-(power-shield));b.impact=.26;b.lockTime=5.2
    this.p.hitConfirm=.22
    if(this.p.stats.echo)this.p.ping=Math.max(0,this.p.ping-this.p.stats.echo)
    const y=groundY(b.x,b.z)+BOTS[b.kind].lift
    this.event(shield?'barrier':'spark',b,y,power,b)
    if(!b.hp){
      change(b,'offline')
      this.event('collapse',b,y,power,b)
      this.fallen.push(b);this.kills++;this.scored+=BOTS[b.kind].points
    }
  }
  hitPilot(power:number,from:Point){
    const p=this.p
    if(p.hp<=0)return
    const incoming=power*(p.barrier>0?RUN.boostFraction:1)
    const block=Math.min(p.shield,incoming)
    p.shield-=block
    if(block>0&&!p.shield&&p.stats.phase&&!p.phaseDelay){
      p.barrier=Math.max(p.barrier,p.stats.phase)
      p.phaseDelay=RUN.phaseWait
      this.event('phase',p,p.y+1.4)
      if(p.stats.breakScan){
        p.scan=Math.max(p.scan,p.stats.breakScan)
        this.event('scan',p,p.y,p.stats.scan)
      }
    }
    const loss=(incoming-block)*(1-p.stats.guard/100)
    this.absorbed+=block
    p.hp=Math.max(0,p.hp-loss)
    p.reflect=RUN.shieldWait;p.hurt=.55;p.lastHit=loss;p.impactAngle=angleTo(p,from)
    this.event(loss?'hurt':'barrier',p,p.y+1.4,Math.ceil(loss))
  }
  private pulses(dt:number){
    for(const a of this.pool){
      if(!a.active)continue
      a.life-=dt
      if(a.life<=0){a.active=false;continue}
      const steps=Math.max(1,Math.ceil(Math.hypot(a.vx,a.vz)*dt/.56))
      const dx=a.vx*dt/steps,dy=a.vy*dt/steps,dz=a.vz*dt/steps
      for(let n=0;n<steps&&a.active;n++){
        a.x+=dx;a.z+=dz;a.y+=dy
        if(cover(this.nav.index,a.x,a.y,a.z,.04)||a.y<=groundY(a.x,a.z)){
          // Resolve the contact within the last substep so close impacts stay under the sight.
          let hit=0,clear=1
          for(let i=0;i<7;i++){
            const t=(hit+clear)*.5,x=a.x-t*dx,z=a.z-t*dz,y=a.y-t*dy
            if(y<=groundY(x,z)||cover(this.nav.index,x,y,z,.04))hit=t
            else clear=t
          }
          a.x-=hit*dx;a.y-=hit*dy;a.z-=hit*dz
          a.active=false;this.event('spark',a,Math.max(groundY(a.x,a.z),a.y));break
        }
        if(a.owner<0){
          for(const b of this.bots){
            if(b.state==='offline'||dist2(a,b)>(BOTS[b.kind].radius+.61)**2)continue
            if(Math.abs(a.y-(groundY(b.x,b.z)+BOTS[b.kind].lift))>2.6)continue
            this.hitBot(b,a.power)
            if(a.piercing&&b.hp===0){
              a.piercing=false
              a.power=Math.ceil(a.power*.7)
              this.event('pierce',a,a.y,a.power,b)
            }else a.active=false
            break
          }
        }else if(dist2(a,this.p)<(this.p.stats.radius+.32)**2&&Math.abs(a.y-this.p.y-1.6)<2.45){
          this.hitPilot(a.power,this.bots.find(b=>b.id===a.owner)??a)
          a.active=false
        }
      }
    }
  }
  step(input:Axes,dt:number){
    const p=this.p
    if(p.hp<=0)return
    const bump=p.bump,lastTravel=p.travel
    drive(p,p.stats,input,this.nav.index,dt,s=>{
      this.events.push({type:'timber',treeId:s.treeId,x:s.x,z:s.z,y:s.y+.48,value:p.yaw+(p.velocity<0?Math.PI:0)})
    })
    if(p.stats.regenPerMeter){
      p.energy=Math.min(p.stats.energy,p.energy+Math.abs(p.travel-lastTravel)*p.stats.regenPerMeter)
    }
    if(p.stats.waterShield&&p.ground==='water'){
      p.shield=Math.min(p.stats.shield,p.shield+Math.abs(p.travel-lastTravel)*p.stats.waterShield)
    }
    if(bump<=0&&p.bump>0)this.event('bump',p,p.y+.36)
    for(const key of timers)p[key]=Math.max(0,p[key]-dt)
    if(p.recharge>0){
      p.recharge=Math.max(0,p.recharge-dt)
      if(!p.recharge){p.energy=p.stats.energy;this.event('full',p,p.y+2)}
    }else if(!p.jam)p.energy=Math.min(p.stats.energy,p.energy+RUN.energyReturn*dt)
    if(!p.reflect)p.shield=Math.min(p.stats.shield,p.shield+RUN.shieldRate*dt)
    const aim=this.nearest(input)
    p.target=aim?.id??-1
    // Only a fresh click can queue a shot. Holding and releasing never queues an extra round.
    if(input.pressed&&!p.recharge&&p.pulse<.115)this.pending=.12+Math.abs(wrapAngle(input.yaw-p.upper))/DRIVE.turnLimit
    else this.pending=Math.max(0,this.pending-dt)
    if((input.fire||this.pending>0)&&!p.pulse&&Math.abs(wrapAngle(input.yaw-p.upper))<.001){
      this.pending=0
      this.emit(input,aim)
    }
    for(const b of this.bots){
      think(b,p,this.bots,this.nav,this.rng,dt,this)
      if(b.state==='offline'||b.state==='sleep'||dist2(p,b)>BRAIN.cull**2)continue
      const r=BOTS[b.kind].radius
      separate(b,p,p.stats.radius+r,this.nav,r)
      for(const o of this.bots){
        if(b===o||o.state==='offline'||dist2(b,o)>25)continue
        separate(b,o,(r+BOTS[o.kind].radius)*1.025,this.nav,r)
      }
    }
    this.pulses(dt)
  }
}
