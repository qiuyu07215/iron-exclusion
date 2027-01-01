import {test} from 'node:test'
import assert from 'node:assert/strict'
import { STEP } from '../core/loop'
import { idleAxes } from '../core/input'
import { Layout } from '../world/layout'
import { Navigation } from '../ai/navigation'
import { plan, populate, INTRO_SEED } from '../world/sortie'
import { PORTS, SPAWN } from '../config/map'
import { Raid } from '../gameplay/raid'
import { RUN } from '../config/rules'
import { units,volume } from '../inventory/bag'
import { Evac } from '../extraction/evac'
const layout=new Layout(),nav=new Navigation(layout.index)
function play(seed=INTRO_SEED){return new Raid({seed,hull:'atlas',fit:{},hp:155,kits:1},layout,nav)}
test('sortie seed controls event, sites, machines, exits and weather',()=>{
  const a=play(312),b=play(312),c=play(313)
  assert.deepEqual(a.snapshot(),b.snapshot())
  assert.notDeepEqual(a.boxes,c.boxes);assert.notDeepEqual(a.combat.bots,c.combat.bots)
  const weather=new Set(),exits=new Set(),signals=new Set()
  for(let seed=0;seed<100;seed++){
    const s=plan(seed),world=populate(layout,s)
    weather.add(s.weather);signals.add(s.event.key)
    for(const port of s.ports){assert.notEqual(port.id,'south');exits.add(port.id)}
    assert.equal(new Set(s.ports).size,s.ports.length)
    assert.ok(s.ports.length>=2)
    assert.ok(world.boxes.length>=75&&world.bots.length>=28)
    for(const p of [...world.boxes,...world.bots])assert.ok(!layout.index.blocked(p.x,p.z,2.75),seed+' / '+p.kind+' x'+p.x+' z'+p.z)
  }
  assert.equal(weather.size,5);assert.equal(exits.size,PORTS.length-1);assert.equal(signals.size,3)
})
test('all candidate exits and featured caches have open routes from entry',()=>{
  for(const p of PORTS)assert.ok(nav.path(SPAWN,p,2.22,44000).length>0,p.name)
  for(let i=0;i<8;i++){
    const s=play(i)
    assert.ok(nav.path(SPAWN,s.signal,2.22,44000).length>0)
  }
})
test('entry loot, disabled southern station and remote evacuation survive restore',()=>{
  const raid=play()
  for(let n=0;n<110;n++)raid.step({...idleAxes(),throttle:1},STEP)
  const box=raid.open()!
  assert.ok(box);assert.ok(raid.takeAll(box)>0);assert.equal(box.bag.length,0)
  const total=volume(raid.bag)
  assert.equal(raid.move(undefined,true,'bolt',1),1)
  raid.step({...idleAxes(),brake:true},STEP)
  const dropped=raid.open()!
  assert.equal(dropped.kind,'drop')
  assert.equal(raid.takeAll(dropped),1);assert.equal(volume(raid.bag),total)
  const next=Raid.restore(raid.snapshot(),layout,nav)
  for(const run of [raid,next]){
    Object.assign(run.p,{x:0,z:379,velocity:0})
    for(let i=0;i<360;i++)run.step({...idleAxes(),brake:true},STEP)
    assert.equal(run.evac.progress,0)
    const port=run.nearest
    Object.assign(run.p,{x:port.x,z:port.z})
    for(let i=0;i<360&&!run.result;i++)run.step({...idleAxes(),brake:true},STEP)
    assert.equal(run.result?.outcome,'extracted')
    assert.equal(run.result?.port,port.name)
    assert.equal(units(run.result!.bag),6)
    assert.equal(run.finish('abort').outcome,'extracted')
  }
  assert.deepEqual(next.snapshot(),raid.snapshot())
})
test('leaving resets countdown, expiration and lost integrity end a raid',()=>{
  const evac=new Evac([PORTS[0]])
  evac.step(PORTS[0],50,60,4.5);evac.step(SPAWN,50,55,STEP)
  assert.equal(evac.progress,0)
  assert.equal(evac.step(PORTS[0],50,0,5),'timeout')
  const a=play();a.elapsed=RUN.duration-STEP;a.step(idleAxes(),STEP)
  assert.equal(a.result?.outcome,'timeout')
  const b=play();b.combat.hitPilot(1000,{x:1,z:3});b.step(idleAxes(),STEP)
  assert.equal(b.result?.outcome,'broken')
  const c=play();assert.equal(c.finish('abort').outcome,'abort')
})
