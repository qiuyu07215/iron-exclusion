import assert from 'node:assert/strict'
import {test} from 'node:test'
import {STEP} from '../core/loop'
import {idleAxes} from '../core/input'
import {HALF,SPAWN} from '../config/map'
import {statsFor} from '../config/vehicles'
import {chassis,drive} from '../vehicle/drive'
import {Spatial} from '../physics/spatial'

test('drive ramps, brakes, rotates upper independently and slides along walls',()=>{
  const p=chassis(SPAWN),index=new Spatial(),stats=statsFor('atlas')
  const axes={...idleAxes(),throttle:1,yaw:1.56}
  drive(p,stats,axes,index,STEP)
  assert.ok(p.velocity>0&&p.velocity<1)
  for(let i=0;i<60;i++)drive(p,stats,axes,index,STEP)
  assert.equal(p.yaw,0);assert.ok(p.upper>1.5)
  const z=p.z
  index.add({x:0,z:z-10,hx:12,hz:.2,y:0,h:10,round:false})
  for(let i=0;i<180;i++)drive(p,stats,axes,index,STEP)
  assert.ok(p.z>=z-10+.2+stats.radius-.001&&p.z<z-6)
  index.move(p,5,-120,stats.radius)
  assert.ok(p.x>4.9&&p.z>z-10)
  for(let i=0;i<120;i++)drive(p,stats,{...axes,throttle:-1},index,STEP)
  assert.ok(p.velocity<0&&p.z>z)
  for(let i=0;i<80;i++)drive(p,stats,{...axes,brake:true},index,STEP)
  assert.equal(p.velocity,0)
})
test('round obstacles, high velocity and bounds prevent tunneling',()=>{
  const index=new Spatial(),p={x:0,z:32}
  index.add({x:0,z:0,hx:2,hz:2,round:true,y:0,h:6})
  index.move(p,0,-130,2)
  assert.equal(p.z,4)
  index.move(p,950,0,2)
  assert.equal(p.x,HALF-2)
})
