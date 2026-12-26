import assert from 'node:assert/strict'
import {test} from 'node:test'
import {STEP} from '../core/loop'
import {Rng,dist} from '../core/math'
import {idleAxes} from '../core/input'
import {Combat, pilot} from '../gameplay/combat'
import {Spatial} from '../physics/spatial'
import {Navigation} from '../ai/navigation'
import {robot,change,type State} from '../ai/brain'
import {BOTS,type BotKind} from '../config/bots'
function setup(kind:BotKind='patrol',z=300) {
  const rng=new Rng(5612),p=pilot('atlas',{},155,1)
  const b=robot(kind,{x:0,z},1,rng)
  const nav=new Navigation(new Spatial())
  const c=new Combat(p,[b],nav,rng)
  return {b,c,p,rng,nav}
}
test('alert, pursuit, attack and leash return states occur before idling',()=>{
  const {p,b,c}=setup()
  const seen=new Set<State>()
  for(let i=0;i<330;i++){c.step(idleAxes(),STEP);seen.add(b.state)}
  assert.deepEqual([...seen],['alert','chase','attack'])
  assert.ok(p.shield<p.stats.shield)
  p.z=410
  b.x=10
  for(let i=0;i<1200;i++){c.step(idleAxes(),STEP);seen.add(b.state)}
  assert.ok(seen.has('return')&&seen.has('idle'))
})
test('pulse pool, barrier, energy and one-time disable rewards',()=>{
  const {c,p,b}=setup('warden')
  const start=c.pool[0]
  for(let i=0;i<230;i++)c.step({...idleAxes(),fire:true},STEP)
  assert.equal(b.state,'offline');assert.equal(c.kills,1)
  c.hitBot(b,999)
  assert.equal(c.kills,1);assert.equal(c.fallen.length,1)
  assert.ok(p.energy<p.stats.energy)
  c.charge()
  for(let i=0;i<200;i++)c.step(idleAxes(),STEP)
  assert.equal(p.energy,p.stats.energy);assert.equal(start,c.pool[0])
  assert.equal(c.scan(),true);assert.equal(c.scan(),false)
  const before=p.shield
  c.hitPilot(10,b)
  assert.equal(p.shield,before-3.5)
  c.hitPilot(300,b);assert.ok(p.hp<p.stats.hp)
  assert.ok(c.repair());assert.equal(p.kits,0);assert.equal(c.repair(),false)
  assert.equal(c.scored,BOTS.warden.points)
})
test('obstacle blocks sensing, pulses and navigation cannot cut through it',()=>{
  const rng=new Rng(771),p=pilot('atlas',{},155,1)
  const b=robot('patrol',{x:0,z:292},1,rng)
  const index=new Spatial()
  index.add({x:0,z:307,y:-2,hx:12,hz:1.4,round:false,h:15})
  const nav=new Navigation(index)
  const c=new Combat(p,[b],nav,rng)
  b.wait=10
  for(let i=0;i<190;i++)c.step({...idleAxes(),fire:true},STEP)
  assert.equal(b.state,'idle');assert.equal(b.hp,BOTS.patrol.hp)
  const path=nav.path(p,b,1.9)
  assert.ok(path.length>1)
  let prev:{x:number;z:number}=p
  for(const pt of path){assert.ok(index.clear(prev,pt,1.9));prev=pt}
  b.home={x:0,z:324};change(b,'return')
  for(let i=0;i<650;i++){
    c.step(idleAxes(),STEP)
    assert.ok(!index.blocked(b.x,b.z,BOTS.patrol.radius-.001))
    if(b.z>311)break
  }
  assert.ok(b.z>311)
})
test('support bots share energy and offline units remain inert',()=>{
  const {c,b,rng}=setup('link')
  const other=robot('warden',{x:9,z:301},2,rng)
  other.shield=0;c.bots.push(other)
  for(let i=0;i<200;i++)c.step(idleAxes(),STEP)
  assert.ok(other.shield>0)
  c.hitBot(b,999)
  const pos={...b}
  for(let i=0;i<200;i++)c.step(idleAxes(),STEP)
  assert.equal(dist(pos,b),0)
  assert.equal(b.state,'offline')
})
