import assert from 'node:assert/strict'
import {test} from 'node:test'
import {STEP} from '../core/loop'
import {Rng,dist2} from '../core/math'
import {idleAxes} from '../core/input'
import {Combat,pilot} from '../gameplay/combat'
import {echoContact,marked,recognized} from '../gameplay/contacts'
import {Spatial} from '../physics/spatial'
import {Navigation} from '../ai/navigation'
import {robot,change} from '../ai/brain'
import {BRAIN} from '../config/bots'
import {DISTRICTS,PORTS} from '../config/map'
import {INTRO_SEED,plan,populate,INITIAL_ROBOTS,INITIAL_CONTAINERS} from '../world/sortie'
import {Layout} from '../world/layout'
import {Raid} from '../gameplay/raid'
import {fresh} from '../progression/profile'
import {begin} from '../economy/base'
import {decodeSave,encodeSave} from '../save/store'

const layout=new Layout(),nav=new Navigation(layout.index)
function sample(){
  const roll=new Rng(173),p=pilot('atlas',{},155,1),s=new Spatial()
  const b=robot('patrol',{x:0,z:305},0,roll)
  b.wait=12;change(b,'sleep')
  const c=new Combat(p,[b],new Navigation(s),roll)
  return {p,b,c,s}
}

test('quiet contacts are hidden on approach and the first reticle stays neutral',()=>{
  const run=new Raid(begin(fresh(),INTRO_SEED)!,layout,nav)
  for(let i=0;i<180;i++){
    run.step(idleAxes(),STEP)
    assert.equal(run.p.target,-1)
  }
  assert.equal(run.combat.bots.some(b=>marked(run.p,b,layout.index)),false)
  const {c,p,b,s}=sample()
  for(let i=0;i<350;i++)c.step(idleAxes(),STEP)
  assert.equal(b.state,'sleep')
  assert.ok(!recognized(p,b)&&!marked(p,b,s)&&p.target===-1)
  assert.ok(c.scan())
  c.step(idleAxes(),STEP)
  assert.ok(echoContact(p,b)&&!marked(p,b,s))
  assert.equal(p.target,-1)
  assert.equal(b.state,'sleep')
  p.scan=0
  c.step(idleAxes(),STEP)
  assert.equal(p.target,-1)
  assert.equal(marked(p,b,s),false)
})

test('walls block approach, supply noise and assisted selection, even during scan',()=>{
  const {c,p,b,s}=sample()
  s.add({x:0,z:309,y:0,hx:6,hz:.6,round:false,h:11})
  p.z=315
  c.scan();c.disturb(p)
  for(let i=0;i<100;i++)c.step({...idleAxes(),fire:true},STEP)
  assert.equal(b.state,'sleep');assert.equal(p.target,-1)
  assert.ok(echoContact(p,b))
  p.scan=0
  assert.equal(marked(p,b,s),false)
})

test('approach, disturbance and a hit each wake once and allow time to react',()=>{
  for(const reason of ['approach','loot','hit']){
    const {c,p,b}=sample()
    if(reason==='approach')p.z=315
    if(reason==='loot'){c.disturb(p);c.disturb(p)}
    if(reason==='hit')c.hitBot(b,1)
    for(let i=0;i<Math.floor(BRAIN.startup/STEP);i++)c.step(idleAxes(),STEP)
    const events=c.drain()
    assert.equal(events.filter(e=>e.type==='wake').length,1)
    assert.equal(events.some(e=>e.type==='red'),false)
    assert.equal(b.state,'waking')
    for(let i=0;i<140;i++)c.step(idleAxes(),STEP)
    assert.equal(b.state,'attack')
    assert.ok(c.drain().some(e=>e.type==='red'))
  }
})

test('actual cache discovery can wake a hidden robot and the startup survives a save',()=>{
  const profile=fresh(),run=new Raid(begin(profile,INTRO_SEED)!,layout,nav)
  const b=run.combat.bots[0]
  Object.assign(b,{x:0,z:287,home:{x:0,z:287},wait:10})
  change(b,'sleep')
  run.p.z=304
  run.step(idleAxes(),STEP)
  assert.equal(run.nearby,run.first)
  assert.equal(b.state,'sleep')
  run.open()
  assert.equal(b.state,'waking')
  const saved=decodeSave(encodeSave({profile,snapshot:run.snapshot()}))!
  const loaded=Raid.restore(saved.snapshot!,layout,nav)
  for(let i=0;i<240;i++)for(const r of [run,loaded])r.step(idleAxes(),STEP)
  assert.deepEqual(loaded.snapshot(),run.snapshot())
})

test('extended seeds distribute hidden units and all six prototypes, while respecting exit space',()=>{
  const counts=new Set<number>()
  for(let seed=0;seed<48;seed++){
    const {boxes,bots}=populate(layout,plan(seed))
    assert.equal(bots.length,INITIAL_ROBOTS);assert.equal(boxes.length,INITIAL_CONTAINERS)
    const sleepers=bots.filter(b=>b.state==='sleep')
    assert.ok(sleepers.length>0)
    counts.add(sleepers.length)
    for(const b of bots)for(const p of PORTS)assert.ok(dist2(b,p)>=24**2)
    for(const id of ['phase','tide','magnet','dynamo','echo','firefly']){
      assert.ok(boxes.some(c=>c.bag.some(s=>s.id===id)))
    }
    for(const d of DISTRICTS)assert.ok(boxes.filter(c=>c.zone===d.id).length>=d.crates)
  }
  assert.ok(counts.size>3)
})
