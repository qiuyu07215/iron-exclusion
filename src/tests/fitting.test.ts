import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Layout} from '../world/layout'
import {Navigation} from '../ai/navigation'
import {INTRO_SEED} from '../world/sortie'
import {chassis,drive} from '../vehicle/drive'
import {idleAxes} from '../core/input'
import {STEP} from '../core/loop'
import {RUN} from '../config/rules'
import {FIELD_MODULES,statsFor} from '../config/vehicles'
import {fresh} from '../progression/profile'
import {resolveRaid} from '../progression/resolve'
import {begin,sellAll} from '../economy/base'
import {Raid} from '../gameplay/raid'
import {quantity,volume,put,take} from '../inventory/bag'
import {encodeSave,decodeSave,SaveStore,SAVE_KEY} from '../save/store'
import {Spatial} from '../physics/spatial'
import {riverZ} from '../world/terrain'

const layout=new Layout(),nav=new Navigation(layout.index)
function make(known:string[]=[]){
  const profile=fresh()
  profile.modules.push(...known)
  const r=new Raid(begin(profile,INTRO_SEED)!,layout,nav)
  return {profile,r}
}

test('each mounting keeps one physical sample or uses a permanent blueprint, never both',()=>{
  const {r}=make(['s1','dynamo'])
  for(const m of FIELD_MODULES){
    const known=m.id==='dynamo'
    if(!known)assert.equal(r.swap(m.slot,m.id).ok,false)
    put(r.bag,m.id,1)
    assert.ok(r.swap(m.slot,m.id).ok)
    assert.equal(quantity(r.bag,m.id),known?1:0)
    assert.equal(r.mounted.includes(m.id),!known)
    assert.deepEqual(r.p.stats,statsFor('atlas',r.fit))
    assert.ok(!r.swap(m.slot,m.id).ok)
    assert.ok(!r.swap(m.slot==='cell'?'cargo':'cell',m.id).ok)
    assert.ok(r.swap(m.slot).ok)
    assert.equal(quantity(r.bag,m.id),1)
  }
  assert.deepEqual(r.mounted,[])
  assert.ok(!r.swap('shell','s2').ok)
  assert.ok(r.swap('shell','s1').ok)
  assert.ok(r.swap('shell','phase').ok)
  assert.ok(r.swap('shell','s1').ok)
  assert.equal(quantity(r.bag,'phase'),1)
})

test('removing an expanded hold is atomic and accounts for the detached module',()=>{
  const {r}=make()
  put(r.bag,'magnet',1)
  assert.ok(r.swap('cargo','magnet').ok)
  put(r.bag,'wire',60)
  for(const expected of [60,52]){
    const before=r.snapshot()
    const result=r.swap('cargo')
    assert.equal(result.ok,false);assert.match(result.message,/腾出/)
    assert.deepEqual(r.snapshot(),before)
    assert.equal(volume(r.bag),expected)
    take(r.bag,'wire',expected===60?8:4)
  }
  assert.ok(r.swap('cargo').ok)
  assert.equal(volume(r.bag),52)
  assert.equal(quantity(r.bag,'magnet'),1)
})

test('field refits cannot reset recharge, heal, restore shields or bypass phase delay',()=>{
  const {r}=make(['phase','dynamo','s1'])
  Object.assign(r.p,{hp:58,energy:8,shield:3,recharge:1.6,ping:6.1})
  assert.ok(r.swap('cell','dynamo').ok)
  assert.ok(r.swap('shell','phase').ok)
  assert.equal(r.p.stats.energy,122)
  assert.equal(r.p.energy,8);assert.equal(r.p.recharge,1.6);assert.equal(r.p.ping,6.1)
  assert.equal(r.p.hp,58);assert.equal(r.p.shield,3)
  r.combat.hitPilot(3,{x:11,z:303})
  assert.equal(r.p.barrier,2.8);assert.equal(r.p.phaseDelay,RUN.phaseWait)
  assert.ok(r.swap('shell','s1').ok);assert.ok(r.swap('shell','phase').ok)
  r.p.shield=1;r.p.barrier=0
  r.combat.hitPilot(1,{x:11,z:303})
  assert.equal(r.p.barrier,0);assert.equal(r.p.phaseDelay,RUN.phaseWait)
  r.p.energy=121;r.p.shield=54
  r.swap('cell');r.swap('shell')
  assert.equal(r.p.energy,108);assert.equal(r.p.shield,48)
})

test('dynamo recovers on real travel, echo on hit, firefly reports bearings outside normal range',()=>{
  const {r}=make(['dynamo','firefly','echo'])
  assert.ok(!r.boxes[2].discovered)
  r.swap('scan','firefly');r.swap('cell','dynamo');r.swap('pulse','echo')
  r.p.energy=4;r.p.jam=10
  r.step(idleAxes(),STEP)
  assert.equal(r.p.energy,4)
  assert.equal(r.boxes[2].discovered,false)
  assert.match(r.echoes,/物资 .*30–60 m/)
  for(let i=0;i<94;i++)r.step({...idleAxes(),throttle:1},STEP)
  assert.ok(r.meters>8)
  assert.ok(Math.abs(r.p.energy-(4+r.meters*.25))<1e-7)
  r.scan()
  const t=r.p.ping
  r.combat.hitBot(r.combat.bots[0],1)
  assert.equal(r.p.ping,t-1.2)
})

test('tide tracks preserve acceleration in water, magnet gives range but still requires line of sight',()=>{
  const base=chassis({x:82,z:riverZ(82)}),special={...base}
  const index=new Spatial(),axes={...idleAxes(),throttle:1}
  drive(base,statsFor('atlas'),axes,index,STEP)
  drive(special,statsFor('atlas',{drive:'tide'}),axes,index,STEP)
  assert.equal(base.ground,'water');assert.ok(special.velocity>base.velocity)
  const {r}=make(['magnet'])
  r.first.x=0;r.first.z=r.p.z-13.75
  r.step(idleAxes(),STEP);assert.ok(!r.nearby)
  r.swap('cargo','magnet');r.step(idleAxes(),STEP)
  assert.equal(r.nearby,r.first)
  r.first.x=-10;r.first.z=317
  Object.assign(r.p,chassis({x:-20,z:317}))
  r.step(idleAxes(),STEP);assert.ok(!r.nearby)
})

test('successful recovery keeps found parts, sells physical samples, preserves fitting across save',()=>{
  const {r,profile}=make()
  for(const m of FIELD_MODULES){
    put(r.bag,m.id,1)
    assert.ok(r.swap(m.slot,m.id).ok)
  }
  assert.equal(r.bag.length,0)
  const snap=decodeSave(encodeSave({profile,snapshot:r.snapshot()}))!
  assert.deepEqual(snap.snapshot!.fit,r.fit)
  const loaded=Raid.restore(snap.snapshot!,layout,nav)
  assert.deepEqual(loaded.mounted,r.mounted)
  const result=resolveRaid(snap.profile,loaded.finish('extracted'))!
  assert.equal(result.blueprints?.length,6)
  assert.equal(snap.profile.stock.length,6)
  assert.deepEqual(snap.profile.fit.atlas,r.fit)
  assert.ok(sellAll(snap.profile).ok)
  const clean=decodeSave(encodeSave({profile:snap.profile}))!.profile
  assert.equal(clean.stock.length,0);assert.equal(clean.modules.length,6)
  const next=new Raid(begin(clean,13)!,layout,nav)
  assert.deepEqual(next.fit,r.fit)
  assert.deepEqual(next.mounted,[])
})

test('prototype pairs affect water travel, scan reach and shield breaks only with both parts installed',()=>{
  const {r}=make(FIELD_MODULES.map(m=>m.id))
  for(const slot of ['drive','shell','scan'] as const){
    const id=FIELD_MODULES.find(m=>m.slot===slot)!.id
    r.swap(slot,id)
  }
  assert.ok(!r.p.stats.remoteReach&&!r.p.stats.waterShield&&!r.p.stats.breakScan)
  r.swap('cargo','magnet');r.swap('cell','dynamo');r.swap('pulse','echo')
  assert.equal(r.interactRadius,14)
  r.step(idleAxes(),STEP)
  assert.ok(!r.nearby)
  r.combat.hitPilot(r.p.stats.shield,r.combat.bots[0])
  assert.equal(r.p.scan,6);assert.equal(r.scans,0);assert.equal(r.p.ping,0)
  r.step(idleAxes(),STEP)
  assert.equal(r.interactRadius,32)
  assert.equal(r.nearby,r.first)
  assert.ok(r.swap('scan').ok);assert.ok(!r.nearby)
  assert.equal(r.interactRadius,14)
  assert.equal(r.p.stats.remoteReach,undefined)
  Object.assign(r.p,chassis({x:86,z:riverZ(86)},Math.PI/2))
  r.p.shield=0;r.p.reflect=6
  for(let i=0;i<41;i++)r.step({...idleAxes(),throttle:1},STEP)
  assert.ok(r.p.travel>1)
  assert.ok(Math.abs(r.p.shield-r.p.travel*1.5)<.0001)
  r.swap('drive')
  const amount=r.p.shield
  for(let i=0;i<8;i++)r.step({...idleAxes(),throttle:1},STEP)
  assert.equal(r.p.shield,amount)
})
test('abort forfeits mounted finds while v3 active saves retain the base and start safely',()=>{
  const {profile,r}=make(['v1'])
  put(r.bag,'tide',1);r.swap('drive','tide')
  const old=JSON.parse(encodeSave({profile,snapshot:r.snapshot()}))
  old.version=3
  const store=new SaveStore({getItem:k=>k===SAVE_KEY?JSON.stringify(old):null,setItem:()=>{}})
  const saved=store.read()!
  assert.equal(store.status,'recovered')
  assert.equal(saved.snapshot,undefined);assert.equal(saved.profile.active,undefined)
  assert.deepEqual(saved.profile.modules,['v1']);assert.ok(begin(saved.profile,22))
  const report=resolveRaid(profile,r.finish('abort'))!
  assert.equal(quantity(report.bag,'tide'),1);assert.deepEqual(report.blueprints,[])
  assert.deepEqual(profile.fit.atlas,{});assert.deepEqual(profile.modules,['v1'])
  assert.equal(profile.stock.length,0)
  assert.ok(!r.swap('drive','v1').ok)
})
