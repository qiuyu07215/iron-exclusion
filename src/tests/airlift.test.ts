import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Layout} from '../world/layout'
import {Navigation} from '../ai/navigation'
import {arrival,flyOver,landCache,FLIGHT} from '../world/airlift'
import {plan,populate} from '../world/sortie'
import {DISTRICTS,SPAWN,PORTS} from '../config/map'
import {prototypeId} from '../config/vehicles'
import {surface} from '../world/terrain'
import {dist} from '../core/math'
import {Raid} from '../gameplay/raid'
import {idleAxes} from '../core/input'
import {STEP} from '../core/loop'
import {fresh} from '../progression/profile'
import {begin} from '../economy/base'
import {encodeSave,decodeSave} from '../save/store'

const l=new Layout(),nav=new Navigation(l.index)
test('carrier sites are reproducible, clear, within reach and independent of the crate stream',()=>{
  const starts=[SPAWN,...DISTRICTS,...PORTS]
  for(let seed=0;seed<96;seed++){
    const {boxes}=populate(l,plan(seed))
    const p=starts[seed%starts.length]
    const f=flyOver(seed,l,boxes,p,seed*.81)!
    assert.ok(f)
    assert.deepEqual(f,flyOver(seed,l,boxes,p,seed*.81))
    assert.ok(dist(p,f)>=106&&dist(p,f)<=149)
    assert.ok(boxes.every(c=>dist(f,c)>=15)&&PORTS.every(a=>dist(f,a)>=38))
    assert.ok(!l.index.blocked(f.x,f.z,8))
    assert.notEqual(surface(f.x,f.z),'water')
    assert.ok(prototypeId(landCache(seed,f,boxes.length).bag[0].id))
  }
})
test('a timed delivery survives mid-flight resume, lands once, rejects corrupt references',()=>{
  const profile=fresh(),r=new Raid(begin(profile,46)!,l,nav)
  const n=r.boxes.length
  r.elapsed=arrival(46)-.005
  r.step(idleAxes(),STEP)
  assert.equal(r.airlift?.boxId,undefined)
  assert.ok(r.airlift);assert.equal(r.boxes.length,n)
  assert.ok(r.combat.drain().some(e=>e.type==='flyby'))
  const a=decodeSave(encodeSave({profile,snapshot:r.snapshot()}))!.snapshot!
  const loaded=Raid.restore(a,l,nav)
  for(let i=0;i<(FLIGHT.end+3)/STEP;i++)for(const game of [r,loaded])game.step(idleAxes(),STEP)
  assert.deepEqual(loaded.snapshot(),r.snapshot())
  assert.equal(r.airlift.boxId,n)
  assert.equal(r.boxes.length,n+1)
  assert.equal(r.combat.drain().filter(e=>e.type==='touchdown').length,1)
  const snapshot=r.snapshot()
  assert.ok(decodeSave(encodeSave({profile,snapshot}))?.snapshot)
  snapshot.airlift!.boxId=0
  assert.equal(decodeSave(encodeSave({profile,snapshot}))?.snapshot,undefined)
})
