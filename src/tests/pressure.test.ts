import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Layout} from '../world/layout'
import {Raid} from '../gameplay/raid'
import {fresh} from '../progression/profile'
import {begin,equip,fixModule,moduleCost} from '../economy/base'
import {resolveRaid} from '../progression/resolve'
import {idleAxes} from '../core/input'
import {STEP} from '../core/loop'
import {decodeSave,encodeSave} from '../save/store'
import {DISTRICTS,SPAWN} from '../config/map'
import {SLOTS,MODULES,statsFor} from '../config/vehicles'
import {plan} from '../world/sortie'
import {dist} from '../core/math'
import {fieldMap} from '../ui/field'

const layout=new Layout()
test('entry stays closed and every seed offers distinct remote exits',()=>{
  for(let i=0;i<5000;i++){
    const {ports}=plan(i)
    assert.ok(ports.length>=2&&ports.length<=3)
    assert.equal(new Set(ports).size,ports.length)
    for(const port of ports)assert.ok(dist(SPAWN,port)>690)
  }
})
test('planning consumes the deadline but never progresses the world, extraction or cooldown',()=>{
  const profile=fresh(),r=new Raid(begin(profile,42)!,layout)
  const {x,z}=r.nearest
  Object.assign(r.p,{x,z})
  r.scan()
  r.step(idleAxes(),STEP)
  const before=r.snapshot()
  r.planFor(120)
  assert.deepEqual(r.snapshot(),{...before,planning:120})
  const s=decodeSave(encodeSave({profile,snapshot:r.snapshot()}))!
  const loaded=Raid.restore(s.snapshot!,layout)
  assert.equal(loaded.remaining,360-STEP)
  loaded.planFor(600)
  assert.equal(loaded.result?.outcome,'timeout')
  assert.equal(loaded.result?.time,480)
})
test('fog, scan bearings, risk scouting and physical exploration are separate',()=>{
  const profile=fresh(),r=new Raid(begin(profile,716042)!,layout)
  const d=DISTRICTS[0]
  for(const area of DISTRICTS){
    assert.ok(!fieldMap(r).includes(area.name))
    assert.ok(!fieldMap(r).includes(area.detail))
  }
  assert.equal(r.signal.discovered,false)
  r.p.z=d.z+d.r+60
  r.step(idleAxes(),STEP)
  assert.equal(r.knowsRisk(d),false)
  for(const b of r.boxes)b.discovered=true
  Object.assign(r.boxes[1],{x:40,z:r.p.z-40,discovered:false})
  r.scan();r.step(idleAxes(),STEP)
  assert.match(r.echoes,/物资 东北 30–60 m/)
  assert.equal(r.boxes[1].discovered,false)
  assert.ok(r.knowsRisk(d)&&!r.visited.includes(d.id))
  const loaded=Raid.restore(decodeSave(encodeSave({profile,snapshot:r.snapshot()}))!.snapshot!,layout)
  assert.ok(loaded.knowsRisk(d))
  loaded.marker={x:d.x,z:d.z,name:'导航标记'}
  assert.ok(!fieldMap(loaded).includes(d.detail))
  loaded.p.z=d.z
  loaded.step(idleAxes(),STEP)
  loaded.marker={x:d.x,z:d.z,name:'导航标记'}
  assert.ok(fieldMap(loaded).includes(d.detail))
})
test('a used and removed part can break once, persist and be repaired without losing ownership',()=>{
  let damaged=0
  for(let seed=0;seed<50;seed++){
    const profile=fresh()
    profile.modules=['v1']
    profile.fit.courier.drive='v1'
    const r=new Raid(begin(profile,seed)!,layout)
    assert.ok(r.swap('drive','v1').ok&&r.swap('drive').ok)
    const data=decodeSave(encodeSave({profile,snapshot:r.snapshot()}))!
    const loss=Raid.restore(data.snapshot!,layout).finish('abort')
    const result=resolveRaid(data.profile,loss)!
    assert.equal(resolveRaid(data.profile,loss),undefined)
    if(!result.damagedModule)continue
    damaged++
    const p=decodeSave(encodeSave({profile:data.profile}))!.profile
    assert.equal(p.last?.damagedModule,'v1')
    assert.equal(p.fit.courier.drive,undefined)
    assert.ok(!equip(p,'drive','v1').ok)
    assert.deepEqual(p.modules,['v1'])
    const cost=moduleCost('v1')
    p.credits=cost-1
    assert.ok(!fixModule(p,'v1').ok)
    p.credits=cost
    assert.ok(fixModule(p,'v1').ok)
    assert.equal(p.credits,0)
    assert.ok(equip(p,'drive','v1').ok)
  }
  assert.ok(damaged>0&&damaged<50)
})
test('each shop slot offers two non-dominating alternatives',()=>{
  for(const slot of SLOTS){
    const [a,b]=MODULES.filter(m=>m.slot===slot).map(m=>statsFor('atlas',{[slot]:m.id}))
    const diff=(Object.keys(a) as (keyof typeof a)[]).map(k=>(a[k]!-b[k]!)*(['cycle','charge','cooldown'].includes(k)?-1:1))
    assert.ok(diff.some(x=>x>0)&&diff.some(x=>x<0),slot)
  }
})

test('legacy v4 sorties retain time and safely clamp the old battery capacity',()=>{
  const profile=fresh()
  profile.modules=['c1']
  profile.fit.atlas.cell='c1'
  const r=new Raid(begin(profile,716042)!,layout)
  const snapshot=r.snapshot()
  delete snapshot.planning
  delete snapshot.legacyDuration
  delete snapshot.surveyed
  delete snapshot.usedModules
  snapshot.elapsed=600
  snapshot.pilot.energy=140
  snapshot.boxes[4].discovered=true
  const data=decodeSave(encodeSave({profile,snapshot}))!
  const loaded=Raid.restore(data.snapshot!,layout)
  assert.equal(loaded.remaining,120)
  assert.equal(loaded.p.energy,96)
  assert.equal(loaded.signal.discovered,false)
  loaded.planFor(20)
  const again=decodeSave(encodeSave({profile:data.profile,snapshot:loaded.snapshot()}))!
  assert.equal(Raid.restore(again.snapshot!,layout).remaining,100)
})

test('base repair cannot be bypassed by loading, fitting or aborting a new sortie',()=>{
  const profile=fresh()
  profile.modules=['v1','phase']
  profile.damaged=['v1','phase']
  const r=new Raid(begin(profile,0)!,layout)
  assert.equal(r.swap('drive','v1').ok,false)
  const data=decodeSave(encodeSave({profile,snapshot:r.snapshot()}))!
  const loaded=Raid.restore(data.snapshot!,layout)
  assert.equal(loaded.swap('drive','v1').ok,false)
  assert.equal(loaded.swap('shell','phase').ok,false)
  assert.equal(fixModule(data.profile,'phase').ok,false)
  resolveRaid(data.profile,loaded.finish('abort'))
  assert.deepEqual(data.profile.damaged,profile.damaged)
})
