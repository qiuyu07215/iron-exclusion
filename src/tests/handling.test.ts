import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {idleAxes} from '../core/input'
import {STEP} from '../core/loop'
import {Rng} from '../core/math'
import {RUN} from '../config/rules'
import {settingsOf} from '../config/settings'
import {Navigation} from '../ai/navigation'
import {robot} from '../ai/brain'
import {Spatial} from '../physics/spatial'
import {groundY} from '../world/terrain'
import {Layout} from '../world/layout'
import {Combat,pilot} from '../gameplay/combat'
import {Raid} from '../gameplay/raid'
import {drive} from '../vehicle/drive'
import {Follow} from '../render/follow'
import {fresh} from '../progression/profile'
import {begin} from '../economy/base'
import {encodeSave,decodeSave} from '../save/store'

function range(){
  const p=pilot('atlas',{},155,1),index=new Spatial()
  const c=new Combat(p,[],new Navigation(index),new Rng(12))
  return {p,c,index}
}
test('old preferences keep hold and toggle persists',()=>{
  assert.equal(settingsOf({volume:70}).aimMode,'hold')
  assert.equal(settingsOf({aimMode:'toggle'}).aimMode,'toggle')
})
test('steering reaches 90% in 150 ms, reverses in 33 ms and releases cleanly',()=>{
  const {p,index}=range()
  const steer=(steering:number,n:number)=>{
    for(let i=0;i<n;i++)drive(p,p.stats,{...idleAxes(),steering},index,STEP)
  }
  steer(1,9)
  assert.ok(p.spin>p.stats.turn*.9)
  steer(-1,2)
  assert.ok(p.spin<0)
  steer(-1,17)
  const yaw=p.yaw
  steer(0,20)
  assert.ok(Math.abs(p.yaw-yaw)<.06)
  assert.equal(p.upper,0)
})
test('zoom and third person share center on ground at different elevations and distances',()=>{
  for(const pitch of [.065,.105,.21,.48,.81]){
    const {c,p,index}=range()
    const axes={...idleAxes(),pitch,fire:true}
    c.step(axes,STEP)
    assert.ok(c.pool[0].vy<0)
    for(let i=0;i<90&&c.pool[0].active;i++)c.step({...axes,fire:false},STEP)
    const impact=c.events.find(e=>e.type==='spark')!
    assert.ok(impact)
    for(const precision of [false,true]){
      const camera=new PerspectiveCamera(62,16/9)
      new Follow(index).update(camera,p,{...axes,precision},17,62,STEP)
      const pos=new Vector3(impact.x,impact.y,impact.z).project(camera)
      assert.ok(Math.abs(pos.x)<.001&&Math.abs(pos.y)<.005,JSON.stringify({pitch,precision,pos}))
    }
  }
})
test('a tall wall catches a low shot, open air above low cover stays clear',()=>{
  for(const h of [1,12]){
    const {p,c,index}=range()
    index.add({x:0,z:p.z-14,hx:5,hz:.6,round:false,y:p.y,h})
    c.step({...idleAxes(),fire:true},STEP)
    for(let i=0;i<9;i++)c.step(idleAxes(),STEP)
    assert.equal(c.pool[0].active,h===1)
  }
})
test('click during turret traverse fires once on alignment, pause cancels it',()=>{
  for(const cancel of [true,false]){
    const {p,c}=range()
    const input={...idleAxes(),yaw:1.42}
    c.step({...input,fire:true,pressed:true},STEP)
    assert.equal(p.energy,p.stats.energy)
    if(cancel)c.cancelTrigger()
    for(let i=0;i<35;i++)c.step(input,STEP)
    assert.equal(c.events.filter(e=>e.type==='emit').length,cancel?0:1)
    assert.equal(p.energy,p.stats.energy-(cancel?0:RUN.cellCost))
  }
})
test('precision kill pierces only once and the pool clears the flag on reuse',()=>{
  for(const precision of [true,false]){
    const {c,p}=range()
    for(let i=0;i<3;i++){
      const b=robot('patrol',{x:0,z:p.z-18-5*i},i,c.rng)
      b.hp=10;c.bots.push(b)
    }
    c.step({...idleAxes(),precision,fire:true,pitch:.14},STEP)
    for(let i=0;i<30;i++)c.step(idleAxes(),STEP)
    assert.equal(c.kills,precision?2:1)
    assert.equal(c.events.filter(e=>e.type==='pierce').length,Number(precision))
    c.step({...idleAxes(),fire:true},STEP)
    assert.equal(c.pool[0].piercing,false)
  }
})
test('both tree species fall without slowing the tank, persist through a save and reset next sortie',()=>{
  const layout=new Layout(),nav=new Navigation(layout.index),profile=fresh()
  const raid=new Raid(begin(profile,716042)!,layout,nav)
  for(const kind of ['pine','birch']){
    const tree=layout.props.find(s=>s.kind===kind&&!layout.index.blocked(s.x,s.z+4,2.5))!
    assert.ok(tree)
    const p=raid.p
    Object.assign(p,{x:tree.x,z:tree.z+4,y:groundY(tree.x,tree.z+4),velocity:8,yaw:0})
    for(let i=0;i<16;i++)raid.combat.step({...idleAxes(),throttle:1},STEP)
    assert.ok(p.velocity>=8&&p.bump===0)
    assert.equal(raid.combat.drain().filter(e=>e.type==='timber'&&e.treeId===tree.treeId).length,1)
    assert.ok(!raid.combat.nav.index.blocked(tree.x,tree.z,.01))
    assert.ok(layout.index.blocked(tree.x,tree.z,.01))
  }
  const saved=decodeSave(encodeSave({profile,snapshot:raid.snapshot()}))!
  const resumed=Raid.restore(saved.snapshot!,layout,nav)
  assert.deepEqual(resumed.combat.nav.index.felled,raid.combat.nav.index.felled)
  assert.equal(new Raid(raid.launch,layout,nav).combat.nav.index.felled.size,0)
})
