import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Layout} from '../world/layout'
import {Navigation} from '../ai/navigation'
import {INTRO_SEED,plan,INITIAL_CONTAINERS,INITIAL_ROBOTS} from '../world/sortie'
import {chassis} from '../vehicle/drive'
import {idleAxes} from '../core/input'
import {STEP} from '../core/loop'
import {RUN} from '../config/rules'
import {fresh} from '../progression/profile'
import {resolveRaid} from '../progression/resolve'
import {begin} from '../economy/base'
import {Raid,type Snapshot} from '../gameplay/raid'
import {quantity,volume,put} from '../inventory/bag'
import {encodeSave,decodeSave,SaveStore,SAVE_KEY} from '../save/store'
import {Combat,pilot} from '../gameplay/combat'
import {robot} from '../ai/brain'
import {Rng} from '../core/math'
import {Spatial} from '../physics/spatial'

const layout=new Layout(),nav=new Navigation(layout.index)
function make(seed=INTRO_SEED){
  const profile=fresh()
  const run=new Raid(begin(profile,seed)!,layout,nav)
  return {profile,run}
}
function atSignal(seed:number){
  const data=make(seed)
  const r=data.run
  Object.assign(r.p,chassis(r.signal))
  r.step(idleAxes(),STEP)
  assert.equal(r.nearby,r.signal)
  return data
}
test('all three signal events are distinct, apply once and persist across resume',()=>{
  const tested=new Set<string>()
  for(let seed=0;seed<80;seed++){
    const event=plan(seed).event
    if(tested.has(event.key))continue
    tested.add(event.key)
    const {run,profile}=atSignal(seed)
    run.p.shield=3;run.p.energy=17;run.p.recharge=1
    const rare=run.boxes.filter(b=>b.kind==='rare')
    assert.ok(rare.some(b=>!b.discovered))
    const box=run.open()!
    assert.ok(quantity(box.bag,event.bonus))
    assert.equal(quantity(box.bag,'beacon'),1)
    assert.equal(box.bag[0].id,'beacon')
    if(event.key==='radio')assert.ok(rare.every(b=>b.discovered))
    if(event.key==='cargo')assert.ok(box.bag.reduce((n,s)=>n+s.qty,0)>=5)
    if(event.key==='arc'){
      assert.equal(run.p.energy,run.p.stats.energy)
      assert.equal(run.p.recharge,0)
      assert.equal(run.p.shield,run.p.stats.shield)
    }else assert.equal(run.p.shield,3)
    run.p.shield=9
    assert.equal(run.move(box,false,'beacon',1),1)
    assert.ok(run.signalAcquired)
    assert.equal(run.move(box,true,'beacon',1),1)
    assert.equal(run.signalAcquired,false)
    const saved=decodeSave(encodeSave({profile,snapshot:run.snapshot()}))!
    const next=Raid.restore(saved.snapshot!,layout,nav)
    next.step(idleAxes(),STEP)
    assert.equal(next.open(),next.signal)
    assert.equal(next.p.shield<10,true)
    assert.equal(next.opened,1)
    assert.ok(next.takeAll(next.signal))
    assert.ok(next.signalAcquired)
    next.evac.current=next.spec.ports[0]
    const result=resolveRaid(profile,next.finish('extracted'))!
    assert.equal(profile.totals.event,1)
    assert.ok(result.event&&result.credits>=RUN.eventBonus)
  }
  assert.equal(tested.size,3)
})
test('the signal key fits first and a lost key does not pay an event bonus',()=>{
  const {run,profile}=atSignal(3)
  const box=run.open()!
  put(run.bag,'wire',run.p.stats.cargo-2)
  assert.equal(volume(run.bag),run.p.stats.cargo-2)
  assert.equal(run.takeAll(box),1)
  assert.equal(quantity(run.bag,'beacon'),1)
  assert.equal(run.move(undefined,true,'beacon',1),1)
  assert.equal(run.signalAcquired,false)
  const result=resolveRaid(profile,run.finish('extracted'))!
  assert.equal(result.event,false)
  assert.equal(profile.totals.event,0)
})
test('broken snapshot fields keep the known good base and allow immediate relaunch',()=>{
  const {run,profile}=make()
  put(profile.stock,'wire',7)
  const corrupt:((s:Snapshot)=>void)[]=[
    s=>s.boxes.pop(),s=>s.bots.pop(),s=>s.pulse.pop(),
    s=>{s.pulse[0].vx=1e8},s=>{s.bots[0].path=[{x:NaN,z:0}]},
    s=>{s.pilot.velocity=NaN},s=>{s.pilot.energy=1000},
    s=>{s.pilot.hp=-1},s=>{s.pilot.scan=NaN},s=>{s.progress=88},
    s=>put(s.bag,'wire',1000),s=>{s.launch.seed++}
  ]
  for(const change of corrupt){
    const snapshot=run.snapshot()
    change(snapshot)
    const payload=encodeSave({profile,snapshot})
    const store=new SaveStore({getItem:k=>k===SAVE_KEY?payload:null,setItem(){}})
    const restored=store.read()!
    assert.equal(store.status,'recovered')
    assert.equal(restored.snapshot,undefined)
    assert.equal(restored.profile.active,undefined)
    assert.equal(quantity(restored.profile.stock,'wire'),7)
    assert.ok(begin(restored.profile,1))
  }
})
test('valid boundary seeds, active energy, markers and extra drop bags survive v4 storage',()=>{
  for(const seed of [0,1,9,63,INTRO_SEED,0xffffffff]){
    const {run,profile}=make(seed)
    assert.equal(run.boxes.length,INITIAL_CONTAINERS)
    assert.equal(run.combat.bots.length,INITIAL_ROBOTS)
    run.marker={x:300,z:215,name:'导航标记'}
    put(run.bag,'wire',3)
    run.move(undefined,true,'wire',1)
    run.scan()
    for(let i=0;i<80;i++)run.step({...idleAxes(),fire:true,throttle:1},STEP)
    const snapshot=run.snapshot(),payload=encodeSave({profile,snapshot})
    assert.deepEqual(decodeSave(payload)!.snapshot,snapshot)
  }
})
test('camera turn or steep pitch cancels assisted selection. Free pulses follow pitch',()=>{
  const p=pilot('atlas',{},155,1),rng=new Rng(451)
  const c=new Combat(p,[robot('warden',{x:0,z:300},0,rng)],new Navigation(new Spatial()),rng)
  c.step(idleAxes(),STEP);assert.equal(p.target,0)
  c.step({...idleAxes(),yaw:2.7},STEP);assert.equal(p.target,-1)
  c.step({...idleAxes(),pitch:.85,fire:true},STEP)
  assert.equal(p.target,-1);assert.ok(c.pool.some(a=>a.active&&a.vy<0))
})
