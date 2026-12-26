import {test} from 'node:test'
import assert from 'node:assert/strict'
import { Session } from '../core/session'
import {SaveStore} from '../save/store'
import {STEP} from '../core/loop'
import {idleAxes} from '../core/input'
import {INTRO_SEED} from '../world/sortie'

test('campaign session survives suspend, re-open, abort, restart and recruitment reset',()=>{
  const kv=new Map<string,string>()
  const store=()=>new SaveStore({getItem:k=>kv.get(k)??null,setItem:(k,v)=>kv.set(k,v)})
  const a=new Session(store())
  assert.equal(a.flow.screen,'menu')
  a.makeCareer()
  assert.equal(a.flow.screen,'base')
  const raid=a.launch()!
  assert.equal(raid.spec.seed,INTRO_SEED)
  for(let i=0;i<91;i++)raid.step({...idleAxes(),throttle:1},STEP)
  a.flow.back();assert.equal(a.flow.top,'pause')
  assert.ok(a.suspend());assert.equal(a.flow.screen,'menu')
  const b=new Session(store())
  assert.ok(b.saved)
  b.openBase();assert.equal(b.flow.screen,'menu')
  const continued=b.resume()!
  assert.ok(b.flow.live);assert.equal(continued.elapsed,raid.elapsed)
  assert.equal(continued.p.z,raid.p.z)
  assert.equal(b.launch(),undefined)
  assert.equal(b.finish('abort')?.outcome,'abort')
  assert.equal(b.finish('abort'),undefined)
  assert.equal(b.flow.screen,'results')
  b.openBase()
  assert.ok(b.launch());assert.ok(b.flow.live)
  b.finish('timeout')
  assert.equal(b.profile?.totals.runs,2)
  b.makeCareer()
  const c=new Session(store())
  assert.equal(c.profile?.totals.runs,0)
  assert.equal(c.last,undefined)
  assert.equal(c.saved,undefined)
})
