import assert from 'node:assert/strict'
import {test} from 'node:test'
import {robot} from '../ai/brain'
import {Rng} from '../core/math'
import {idleAxes} from '../core/input'
import {STEP} from '../core/loop'
import {Navigation} from '../ai/navigation'
import {Spatial} from '../physics/spatial'
import {pilot,Combat} from '../gameplay/combat'
test('a dart changes lateral position under a stationary stream of energy',()=>{
  const rng=new Rng(5612),p=pilot('atlas',{},155,1)
  const b=robot('dart',{x:0,z:300},1,rng)
  const c=new Combat(p,[b],new Navigation(new Spatial()),rng)
  let lateral=0
  for(let i=0;i<175;i++){
    c.step({...idleAxes(),fire:true},STEP)
    lateral=Math.max(lateral,Math.abs(b.x))
  }
  assert.ok(lateral>3)
  assert.ok(b.hp>0&&b.hp<65)
})
