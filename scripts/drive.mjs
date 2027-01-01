import assert from 'node:assert/strict'
import {recognized} from '../src/gameplay/contacts.ts'
import {angleTo,dist,wrapAngle} from '../src/core/math.ts'
import {STEP} from '../src/core/loop.ts'
import {idleAxes} from '../src/core/input.ts'
import {FIELD_MODULES} from '../src/config/vehicles.ts'
import {volume} from '../src/inventory/bag.ts'
export function driveTo(r,target,kind){
  const l=r.layout,nav=r.combat.nav
  const p=r.p,rad=p.stats.radius
  let route=[],last=p.travel,stale=0
  // Stop at corners, converge on the next segment, and account for inertia.
  for(let i=0;i<60*190&&!r.result;i++){
    if(kind==='approach'&&r.evac.current&&Math.abs(p.velocity)<.5)return
    if(kind==='box'&&r.nearby===target&&p.velocity<1){
      const b=r.open()
      r.takeAll(b)
      for(const m of FIELD_MODULES)if(r.bag.some(s=>s.id===m.id)&&!r.licensed.includes(m.id))r.swap(m.slot,m.id)
      assert.ok(volume(r.bag)<=p.stats.cargo)
      return
    }
    const stop=kind==='box'?Math.min(6,r.interactRadius-.45):7
    const arrived=dist(p,target)<stop&&(kind!=='box'||r.nearby===target)
    if(!route.length&&!arrived){
      for(const margin of [.6,.23,0]){
        route=nav.path(p,target,rad+margin,130000)
        if(route.length)break
      }
      assert.ok(route.length,'No route to '+JSON.stringify({target:target.id,kind,x:p.x,z:p.z}))
    }
    while(route.length>1&&(dist(p,route[0])<.48||i%9===0&&l.index.clear(p,route[1],rad+.33)))route.shift()
    const at=route[0]||target
    const delta=wrapAngle(angleTo(p,at)-p.yaw-p.spin*.135)
    const d=dist(p,at)
    const max=Math.min(p.stats.speed,Math.sqrt(35*Math.max(.1,d-(route.length>1 ? .12 : 1.8))))
    const input=idleAxes()
    input.steering=arrived||Math.abs(delta)<.004?0:Math.sign(delta)
    input.brake=arrived||p.velocity>max+.25||Math.abs(delta)>.17
    input.throttle=input.brake?0:1
    if(!p.ping)r.scan()
    if(p.hp<p.stats.hp-40)r.repair()
    let best=Infinity,bot
    for(const b of r.combat.bots){
      if(!recognized(p,b))continue
      const dx=dist(p,b)
      if(dx<best&&l.index.clear(p,b,.32)){best=dx;bot=b}
    }
    input.yaw=bot?angleTo(p,bot):p.yaw
    input.fire=!!bot&&Math.abs(wrapAngle(input.yaw-p.upper))<.12
    r.step(input,STEP)
    r.combat.drain()
    if(i%60===59){
      if(!arrived&&p.travel-last<.4)stale++
      else stale=0
      if(stale===3){route=[];stale=0}
      last=p.travel
    }
  }
  if(!r.result)throw Error('Travel timeout '+JSON.stringify({target:target.id,kind,x:p.x,z:p.z,at:route[0],near:r.nearby?.id}))
}
