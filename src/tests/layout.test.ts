import {test} from 'node:test'
import assert from 'node:assert/strict'
import { Layout } from '../world/layout'
import { BRIDGES,ENTRY,SPAWN,PORTS,ROWS,HALF } from '../config/map'
import { riverZ, elevation, surface } from '../world/terrain'
import {TRAILS} from '../world/trails'
import {POOLS} from '../config/map'
import {HULLS,VEHICLES} from '../config/vehicles'
test('fixed industrial skeleton, all main roads open and entry reachable',()=>{
  const a=new Layout(),b=new Layout()
  assert.deepEqual(a.props,b.props)
  assert.ok(a.props.length>1200)
  assert.ok(a.index.clear(SPAWN,ENTRY,2.45))
  for(const port of PORTS)assert.ok(!a.index.blocked(port.x,port.z,11),port.name)
  for(const x of BRIDGES){
    for(let z=-HALF+40;z<=HALF-40;z++)assert.equal(a.index.blocked(x,z,2.65),false,'lane '+x+' / '+z)
    const z=riverZ(x)
    assert.equal(surface(x,z),'deck')
    assert.ok(elevation(x,z)>-2.5)
  }
  for(const z of ROWS)for(let x=-HALF+40;x<=HALF-40;x++)
    assert.equal(a.index.blocked(x,z,2.65),false,'crossing '+x+' / '+z)
  assert.ok(elevation(-243,-215)>elevation(0,11)+18)
})
test('curved roads stay clear for the widest hull and lakes have shallow beds',()=>{
  const a=new Layout()
  const radius=Math.max(...HULLS.map(h=>VEHICLES[h].stats.radius))+.27
  for(const path of TRAILS)for(let i=1;i<path.length;i++){
    const p=path[i]
    assert.ok(!a.index.blocked(p.x,p.z,radius)&&a.index.clear(path[i-1],p,radius),JSON.stringify(p))
    assert.notEqual(surface(p.x,p.z),'water')
  }
  for(const p of POOLS){
    assert.equal(surface(p.x,p.z),'water')
    assert.ok(elevation(p.x,p.z)<p.level)
    assert.ok(!a.index.blocked(p.x,p.z,radius))
  }
})
