import {driveTo} from './drive.mjs'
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
const trials=[['yard','west'],['mill','west'],['power','east'],['farm','garden'],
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
  assert.equal(profile.totals.ports.length,PORTS.length-1)
  assert.equal(profile.tasks.length,CONTRACTS.length)
  assert.equal(new Set(profile.tasks).size,CONTRACTS.length)
  report.passed=true
}catch(e){report.failure=e.stack;console.error(e);process.exitCode=1}
finally{writeFileSync(join(output,'career.json'),JSON.stringify(report,null,2))}
