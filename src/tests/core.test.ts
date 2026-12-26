import {test} from 'node:test'
import assert from 'node:assert/strict'
import {FixedLoop, STEP} from '../core/loop'
import {Flow} from '../core/flow'
import {Rng,wrapAngle,offset} from '../core/math'
import {settingsOf} from '../config/settings'

test('fixed steps independent of refresh rate, limited backlog',()=>{
  for(const hz of [24,30,60,75,144]){
    const loop=new FixedLoop()
    let t=0
    for(let i=0;i<hz*15;i++) loop.advance(1/hz,dt=>{t+=dt})
    assert.ok(Math.abs(t-15)<1e-8)
    assert.equal(loop.advance(42,()=>{}),12)
    loop.reset()
    assert.equal(loop.advance(STEP*.5,()=>{}),0)
  }
})
test('pause stacks and restart clear field overlays',()=>{
  const f=new Flow()
  f.open('loot');assert.equal(f.top,undefined)
  f.goto('raid');assert.ok(f.live)
  f.back();assert.equal(f.top,'pause')
  f.open('guide');f.back();assert.equal(f.top,'pause')
  f.back();assert.ok(f.live)
  f.open('loot');assert.ok(!f.live)
  f.goto('results');f.back();assert.equal(f.screen,'base')
  f.goto('raid');assert.ok(f.live)
})
test('random streams reproducible, independent, north is negative Z',()=>{
  const a=new Rng(123),b=new Rng(123)
  for(let i=0;i<30;i++)assert.equal(a.next(),b.next())
  assert.notEqual(a.fork(6).next(),b.fork(5).next())
  assert.equal(offset({x:0,z:0},0,10).z,-10)
  assert.ok(Math.abs(wrapAngle(Math.PI*2))<1e-10)
  assert.equal(settingsOf({volume:200}).volume,100)
})
