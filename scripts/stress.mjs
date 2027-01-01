// Additional engine-only checks. Each district is a controlled starting position.
// Once a run starts, all movement is by ordinary simulation steps.
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {DISTRICTS} from '../src/config/map.ts'
import {ITEMS} from '../src/config/items.ts'
import {BOTS,BRAIN} from '../src/config/bots.ts'
import {Navigation} from '../src/ai/navigation.ts'
import {Layout} from '../src/world/layout.ts'
import {chassis} from '../src/vehicle/drive.ts'
import {dist2} from '../src/core/math.ts'
import {idleAxes} from '../src/core/input.ts'
import {STEP} from '../src/core/loop.ts'
import {plan,populate,INITIAL_ROBOTS,INTRO_SEED} from '../src/world/sortie.ts'
import {RUN} from '../src/config/rules.ts'
import {Raid} from '../src/gameplay/raid.ts'
import {begin} from '../src/economy/base.ts'
import {fresh} from '../src/progression/profile.ts'
const folder=process.env.ARTIFACTS||'artifacts/stress'
mkdirSync(folder,{recursive:true})
const map=new Layout(),nav=new Navigation(map.index),idle=idleAxes()
const report={mode:'engine, controlled initial positions',passed:false,initialSeeds:512,
  itemFrequency:Object.fromEntries(ITEMS.map(m=>[m.id,0])),simulations:0,steps:0,robotSamples:0,
  maxStationaryTravelSec:0,states:{},shots:0,issues:[],timeoutSteps:0}
const trouble=(what,row)=>{
  if(report.issues.length<8)report.issues.push({what,...row})
}
try{
  for(let seed=0;seed<report.initialSeeds;seed++){
    const data=populate(map,plan(seed))
    const found=new Set(data.boxes.flatMap(b=>b.bag.map(s=>s.id)))
    for(const id of found)report.itemFrequency[id]++
  }
  assert.ok(Object.values(report.itemFrequency).every(n=>n>0),'all items appear on at least one generated map')
  for(const seed of [0,1,2,3,5,46,INTRO_SEED,4294967295]){
    for(const district of DISTRICTS){
      const r=new Raid(begin(fresh(),seed),map,nav)
      assert.ok(!map.index.blocked(district.x,district.z,r.p.stats.radius))
      Object.assign(r.p,chassis(district,0))
      const last=r.combat.bots.map(b=>({x:b.x,z:b.z,state:b.state,frame:0}))
      let live=INITIAL_ROBOTS
      for(let i=0;i<60*38&&!r.result;i++){
        const axes={...idle,yaw:Math.PI*2*i/500,fire:i%120<42}
        if(!r.p.ping)r.scan()
        r.step(axes,STEP)
        for(const e of r.combat.drain())if(e.type==='red')report.shots++
        report.steps++
        assert.equal(r.combat.bots.length,INITIAL_ROBOTS)
        if(i%5!==0)continue
        let next=0
        for(const b of r.combat.bots){
          if(b.state==='offline')continue
          next++
          if(dist2(b,r.p)>BRAIN.cull**2)continue
          report.robotSamples++
          report.states[b.state]=(report.states[b.state]||0)+1
          const prev=last[b.id]
          if(map.index.blocked(b.x,b.z,BOTS[b.kind].radius-.001))trouble('overlap',{seed,district:district.id,i,id:b.id,x:b.x,z:b.z})
          if(b.state!==prev.state||dist2(prev,b)>.7**2||!['patrol','chase','return'].includes(b.state)){
            Object.assign(prev,{x:b.x,z:b.z,state:b.state,frame:i})
          }else{
            const wait=(i-prev.frame)*STEP
            report.maxStationaryTravelSec=Math.max(report.maxStationaryTravelSec,wait)
            if(wait>9)trouble('stationary while pathing',{seed,district:district.id,i,id:b.id,state:b.state,wait})
          }
        }
        assert.ok(next<=live,'robot respawn')
        live=next
      }
      report.simulations++
    }
  }
  const intro=new Raid(begin(fresh(),INTRO_SEED),map,nav)
  for(let i=0;i<Math.ceil(RUN.duration/STEP)+1&&!intro.result;i++){
    intro.step(idle,STEP)
    intro.combat.drain()
    report.timeoutSteps++
  }
  report.timeoutOutcome=intro.result?.outcome
  assert.equal(intro.result?.outcome,'timeout')
  assert.equal(report.timeoutSteps,Math.round(RUN.duration/STEP))
  assert.deepEqual(report.issues,[])
  report.passed=true
}catch(e){report.failure=e.stack;console.error(e);process.exitCode=1}
finally{
  writeFileSync(join(folder,'stress.json'),JSON.stringify(report,null,2))
  console.log(JSON.stringify(report))
}
