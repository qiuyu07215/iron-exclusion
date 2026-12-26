// Automated campaign for the simulation only. The script knows the generated map and
// item locations but uses ordinary driving, interaction and economy functions. It never
// teleports a unit, injects goods, changes timers or forces a successful settlement.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Layout} from '../src/world/layout.ts'
import {plan} from '../src/world/sortie.ts'
import {Navigation} from '../src/ai/navigation.ts'
import {Raid} from '../src/gameplay/raid.ts'
import {recognized} from '../src/gameplay/contacts.ts'
import {angleTo,dist,wrapAngle} from '../src/core/math.ts'
import {STEP} from '../src/core/loop.ts'
import {idleAxes} from '../src/core/input.ts'
import {fresh,levelOf} from '../src/progression/profile.ts'
import {resolveRaid} from '../src/progression/resolve.ts'
import {CONTRACTS,checkTasks} from '../src/progression/contracts.ts'
import {encodeSave,decodeSave} from '../src/save/store.ts'
import {begin,repair,repairCost,sellAll,unlock,equip,buy,select,buyKit} from '../src/economy/base.ts'
import {FIELD_MODULES,MODULE_BY_ID} from '../src/config/vehicles.ts'
import {DISTRICTS,PORTS} from '../src/config/map.ts'
import {worth,volume} from '../src/inventory/bag.ts'
const output=process.env.ARTIFACTS||'artifacts/career'
mkdirSync(output,{recursive:true})
const l=new Layout(),nav=new Navigation(l.index)
const trials=[['yard','south'],['mill','west'],['power','east'],['farm','garden'],
  ['breaker','dock'],['wood','ridge'],['town','north'],['lab','arc'],['quarry','ridge'],['array','arc']]
const report={mode:'deterministic simulation, known generated waypoints, simulated controls',sorties:[],passed:false}
let profile=fresh()
const base=tx=>{assert.ok(tx.ok,tx.message);checkTasks(profile)}
function loadout(n){
  if(n>=3&&!profile.unlocked.includes('mason')&&profile.credits>=6200&&levelOf(profile)>=3)base(unlock(profile,'mason'))
  if(n>=6&&!profile.unlocked.includes('bastion')&&profile.credits>=10600&&levelOf(profile)>=5)base(unlock(profile,'bastion'))
  if(n===1)base(select(profile,'courier'))
  if(n===2)base(select(profile,'atlas'))
  if(repairCost(profile)>0&&profile.credits>=repairCost(profile))base(repair(profile))
  if(!n)base(buy(profile,'v1'))
  if(n===2&&profile.credits>=1570)base(buy(profile,'p1'))
  for(const id of profile.modules){
    const m=MODULE_BY_ID.get(id)
    if(profile.fit[profile.selected][m.slot]!==id)base(equip(profile,m.slot,id))
  }
  if(profile.credits>500&&profile.spares===0)base(buyKit(profile))
}
function driveTo(r,target,kind){
  const p=r.p,rad=p.stats.radius
  let route=[],last=p.travel,stale=0
  // Stop at corners, converge on the next segment, and account for inertia.
  for(let i=0;i<60*190&&!r.result;i++){
    if(kind==='box'&&r.nearby===target&&p.velocity<1){
      const b=r.open()
      r.takeAll(b)
      for(const m of FIELD_MODULES)if(r.bag.some(s=>s.id===m.id)&&!r.licensed.includes(m.id))r.swap(m.slot,m.id)
      assert.ok(volume(r.bag)<=p.stats.cargo)
      return
    }
    const stop=kind==='box'?Math.min(6,r.interactRadius-.45):7
    const arrived=dist(p,target)<stop&&(kind==='exit'||r.nearby===target)
    if(!route.length&&!arrived){
      for(const margin of [.6,.23,0]){
        route=nav.path(p,target,rad+margin,130000)
        if(route.length)break
      }
      assert.ok(route.length,'No route to '+JSON.stringify({target:target.id,kind,x:p.x,z:p.z}))
    }
    while(route.length>1&&(dist(p,route[0])<.48||i%9===0&&l.index.clear(p,route[1],rad+.33)))route.shift()
    const at=route[0]||target
    const delta=wrapAngle(angleTo(p,at)-p.yaw-p.spin*.135)
    const d=dist(p,at)
    const max=Math.min(p.stats.speed,Math.sqrt(35*Math.max(.1,d-(route.length>1 ? .12 : 1.8))))
    const input=idleAxes()
    input.steering=arrived||Math.abs(delta)<.004?0:Math.sign(delta)
    input.brake=arrived||p.velocity>max+.25||Math.abs(delta)>.17
    input.throttle=input.brake?0:1
    if(!p.ping)r.scan()
    if(p.hp<p.stats.hp-40)r.repair()
    let best=Infinity,bot
    for(const b of r.combat.bots){
      if(!recognized(p,b))continue
      const dx=dist(p,b)
      if(dx<best&&l.index.clear(p,b,.32)){best=dx;bot=b}
    }
    input.yaw=bot?angleTo(p,bot):p.yaw
    input.fire=!!bot&&Math.abs(wrapAngle(input.yaw-p.upper))<.12
    r.step(input,STEP)
    r.combat.drain()
    if(i%60===59){
      if(!arrived&&p.travel-last<.4)stale++
      else stale=0
      if(stale===3){route=[];stale=0}
      last=p.travel
    }
  }
  if(!r.result)throw Error('Travel timeout '+JSON.stringify({target:target.id,kind,x:p.x,z:p.z,at:route[0],near:r.nearby?.id}))
}
try{
  for(const [n,[zone,port]] of trials.entries()){
    let seed=n===0?716042:0
    while(plan(seed).district.id!==zone||!plan(seed).ports.some(v=>v.id===port))seed++
    loadout(n)
    const launch=begin(profile,seed)
    assert.ok(launch)
    let r=new Raid(launch,l,nav)
    driveTo(r,r.signal,'box')
    const snapshot=decodeSave(encodeSave({profile,snapshot:r.snapshot()}))
    assert.ok(snapshot?.snapshot,'mid-raid save')
    r=Raid.restore(snapshot.snapshot,l,nav)
    const boxes=r.boxes.filter(b=>b.zone===zone&&b.kind==='rare').sort((a,b)=>a.id-b.id)
    for(const box of boxes.slice(0,3))driveTo(r,box,'box')
    driveTo(r,r.spec.ports.find(v=>v.id===port),'exit')
    assert.ok(r.result)
    const result=resolveRaid(profile,r.result)
    const cargo=worth(profile.stock)
    if(cargo)base(sellAll(profile))
    const row={zone,port,seed,hull:r.p.hull,seconds:+r.elapsed.toFixed(1),meters:Math.round(r.meters),opened:r.opened,
      outcome:result.outcome,credits:profile.credits,level:levelOf(profile),cargo,blueprints:result.blueprints,contracts:profile.tasks.length,
      hp:result.hp,kills:result.kills,event:result.event,visits:result.visited}
    console.log(JSON.stringify(row))
    report.sorties.push(row)
    profile=decodeSave(encodeSave({profile})).profile
    assert.equal(result.outcome,'extracted')
    assert.equal(result.port,PORTS.find(v=>v.id===port).name)
    assert.ok(result.visited.includes(zone))
    assert.ok(result.event)
  }
  report.totals=profile.totals
  report.contracts=profile.tasks
  report.blueprints=profile.modules.filter(id=>FIELD_MODULES.some(m=>m.id===id))
  assert.equal(report.blueprints.length,FIELD_MODULES.length)
  assert.equal(profile.unlocked.length,4)
  assert.equal(profile.totals.regions.length,DISTRICTS.length)
  assert.equal(profile.totals.ports.length,PORTS.length)
  assert.equal(profile.tasks.length,CONTRACTS.length)
  assert.equal(new Set(profile.tasks).size,CONTRACTS.length)
  report.passed=true
}catch(e){report.failure=e.stack;console.error(e);process.exitCode=1}
finally{writeFileSync(join(output,'career.json'),JSON.stringify(report,null,2))}
