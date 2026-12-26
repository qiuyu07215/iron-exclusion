import assert from 'node:assert/strict'
import {test} from 'node:test'
import {PerspectiveCamera} from 'three'
import {idleAxes} from '../core/input'
import {STEP} from '../core/loop'
import {Spatial} from '../physics/spatial'
import {chassis} from '../vehicle/drive'
import {Follow} from '../render/follow'
test('chase camera shortens before tall wall and returns smoothly in reverse view',()=>{
  const index=new Spatial()
  index.add({x:0,z:6,hx:12,hz:1,round:false,h:20,y:-1})
  const p=chassis({x:0,z:0})
  const camera=new PerspectiveCamera()
  const view=new Follow(index)
  view.update(camera,p,idleAxes(),14,62,STEP)
  assert.ok(camera.position.z<5&&camera.position.z>1)
  view.update(camera,p,{...idleAxes(),yaw:Math.PI},14,62,STEP)
  assert.ok(camera.position.z>-8)
  for(let i=0;i<100;i++)view.update(camera,p,{...idleAxes(),yaw:Math.PI},14,62,STEP)
  assert.ok(camera.position.z<-13)
})
