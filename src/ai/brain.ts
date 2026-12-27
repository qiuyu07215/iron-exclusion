import {BOTS, BRAIN, type BotKind} from '../config/bots'
import {Rng, TAU, angleTo, dist, dist2, offset, turn, type Point} from '../core/math'
import type {Navigation} from './navigation'

export type State='sleep'|'waking'|'idle'|'patrol'|'alert'|'chase'|'attack'|'return'|'offline'
export interface Robot extends Point {
  id:number;kind:BotKind;home:Point;state:State;age:number;hp:number;shield:number;yaw:number;goal:Point;path:Point[]
  cooldown:number;boost:number;lost:number;wait:number;jam:number;repath:number;impact:number;visible:boolean
  lockTime:number;linger:number;anchor:Point;tries:number
}
export function robot(kind:BotKind,at:Point,id:number,rng:Rng):Robot {
  const spec=BOTS[kind],p={x:at.x,z:at.z}
  return {id,kind,...p,home:{...p},state:'idle',age:0,hp:spec.hp,shield:spec.shield,yaw:rng.next()*TAU,
    goal:{...p},path:[],cooldown:rng.range(.2,1.6),boost:1,lost:0,wait:rng.range(.15,3.2),jam:0,repath:0,impact:0,
    visible:false,lockTime:0,linger:0,anchor:{...p},tries:0}
}
export interface AiHooks {
  fire(b:Robot):void
  boost(b:Robot,f:Robot):void
  alert(b:Robot):void
  wake?(b:Robot):void
}
export function change(b:Robot,state:State){
  if(state===b.state)return
  b.state=state;b.age=0;b.path=[];b.repath=0;b.jam=0;b.linger=0;b.tries=0
  b.anchor={x:b.x,z:b.z}
  if(state==='offline')b.visible=false
}
function wander(b:Robot,nav:Navigation,rng:Rng){
  for(let i=0;i<12;i++){
    const p=offset(b.home,rng.next()*TAU,rng.range(BRAIN.patrolMin,BRAIN.patrolMax))
    const radius=BOTS[b.kind].radius
    if(!nav.index.blocked(p.x,p.z,radius+.3)&&nav.index.clear(b,p,radius+.03)){
      b.goal=p;change(b,'patrol');return
    }
  }
  b.wait=b.age+1
}
function go(b:Robot,goal:Point,nav:Navigation,speed:number,dt:number) {
  const radius=BOTS[b.kind].radius
  b.repath-=dt
  if(b.repath<=0){
    b.path=nav.path(b,goal,radius+.07)
    b.repath=BRAIN.repath*(.85+(b.id%5)*.085)
  }
  while(b.path.length>1&&dist2(b,b.path[0])<1.82)b.path.shift()
  const target=b.path[0]??goal
  const angle=angleTo(b,target)
  b.yaw=turn(b.yaw,angle,dt*3.15)
  const step=Math.min(dt*speed,dist(b,target))
  const prev={x:b.x,z:b.z}
  const hit=nav.index.move(b,Math.sin(angle)*step,-Math.cos(angle)*step,radius)
  b.jam=hit&&dist2(b,prev)<step*step*.21?b.jam+dt:0
  b.linger+=dt
  if(dist2(b,b.anchor)>4){b.anchor={x:b.x,z:b.z};b.linger=0;b.tries=0}
  if(b.jam>BRAIN.stuck||b.linger>2.45){
    b.tries++
    b.jam=0;b.linger=0;b.repath=0
    if(b.state==='chase')change(b,'return')
    else if(b.state==='patrol'||b.tries>=3){
      change(b,'idle');b.wait=.38
      b.goal={x:b.x,z:b.z}
    }
  }
}
export function think(b:Robot,player:Point,units:Robot[],nav:Navigation,rng:Rng,dt:number,hooks:AiHooks){
  b.age+=dt
  if(b.state==='offline')return
  b.impact=Math.max(0,b.impact-dt)
  b.lockTime=Math.max(0,b.lockTime-dt)
  b.cooldown=Math.max(0,b.cooldown-dt)
  b.boost=Math.max(0,b.boost-dt)
  const spec=BOTS[b.kind],d=dist(b,player),home=dist(b,b.home)
  if(b.state==='sleep'){
    if(d<b.wait&&nav.index.clear(b,player,.33))hooks.wake?.(b)
    return
  }
  if(b.state==='waking'){
    b.yaw=turn(b.yaw,angleTo(b,player),dt*2.14)
    if(b.age>=BRAIN.startup){
      b.cooldown=.43
      b.goal={x:player.x,z:player.z}
      change(b,'chase')
    }
    return
  }
  if(d>BRAIN.cull&&b.state!=='return'&&b.state!=='chase'&&b.state!=='attack'&&b.state!=='alert'){b.visible=false;return}
  const sense=d<spec.sense*(b.state==='chase'||b.state==='attack'?1.24:1)||b.lockTime>0
  const visible=b.visible=sense&&nav.index.clear(b,player,.33)
  if(visible)b.lost=0
  else b.lost+=dt
  if((b.state==='idle'||b.state==='patrol')&&visible&&home<spec.leash){
    change(b,'alert');hooks.alert(b)
  }
  if(['attack','chase','alert'].includes(b.state)&&(home>spec.leash||b.lost>BRAIN.maxPursuit)){
    change(b,'return')
  }
  switch(b.state) {
    case 'idle':
      b.yaw+=dt*.23
      if(b.age>=b.wait){
        if(home>spec.leash*.8)change(b,'return')
        else wander(b,nav,rng)
      }
      break
    case 'patrol':
      if(dist2(b,b.goal)<2||b.age>BRAIN.patrolDuration){
        change(b,'idle');b.wait=rng.range(BRAIN.restMin,BRAIN.restMax)
      }else go(b,b.goal,nav,spec.speed*.45,dt)
      break
    case 'alert':
      b.yaw=turn(b.yaw,angleTo(b,player),dt*3.6)
      // Darts start sidestepping on impact, without firing any earlier.
      if(b.kind==='dart'&&b.impact>0){
        const pos=offset(b,angleTo(b,player),0,Math.sign(Math.sin(b.id)||1)*spec.speed*dt*.7)
        nav.index.move(b,pos.x-b.x,pos.z-b.z,spec.radius)
      }
      if(b.age>=spec.react){b.cooldown=.25;change(b,'chase')}
      break
    case 'chase':
      if(visible&&d<spec.reach){change(b,'attack');break}
      if(visible)b.goal={x:player.x,z:player.z}
      else if(b.lost<.8)b.goal={x:player.x,z:player.z}
      if(d>spec.radius+BRAIN.proximity||!visible)go(b,b.goal,nav,spec.speed,dt)
      break
    case 'attack':{
      if(!visible||d>spec.reach+4){change(b,'chase');break}
      b.yaw=turn(b.yaw,angleTo(b,player),dt*3.3)
      if(b.cooldown<=0){hooks.fire(b);b.cooldown=spec.period*rng.range(.93,1.11)}
      if(b.kind==='dart'||b.kind==='prime'){
        const side=Math.sin(b.age*1.43+b.id)*spec.speed*.56
        const f=d<spec.reach*.49?-spec.speed*.52:0
        const pos=offset(b,b.yaw,f*dt,side*dt)
        nav.index.move(b,pos.x-b.x,pos.z-b.z,spec.radius)
      }
      if(b.kind==='link'&&b.boost<=0){
        const ally=units.find(u=>u!==b&&u.state!=='offline'&&u.state!=='sleep'&&dist2(u,b)<BRAIN.support**2&&u.shield<BOTS[u.kind].shield+12&&nav.index.clear(b,u,.25))
        if(ally){
          ally.shield=Math.min(BOTS[ally.kind].shield+12,ally.shield+BRAIN.boost)
          b.boost=BRAIN.boostTime;hooks.boost(b,ally)
        }
      }
      break
    }
    case 'return':
      if(home<3.5){change(b,'idle');b.wait=1.4}
      else go(b,b.home,nav,spec.speed*.88,dt)
      break
  }
}
// Short range separation also resolves overlaps against static obstacles.
export function separate(a:Point,b:Point,radius:number,nav:Navigation,objectRadius:number){
  const d=dist(a,b)
  if(d>=radius)return
  const k=(radius-d)/Math.max(.001,d)
  nav.index.move(a,d<.001?radius:(a.x-b.x)*k,(a.z-b.z)*k,objectRadius)
}
