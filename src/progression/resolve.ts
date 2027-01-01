import {ECON,RUN} from '../config/rules'
import {Rng} from '../core/math'
import {HULLS,VEHICLES,prototypeId,SLOTS,fittingFor} from '../config/vehicles'
import {ITEM} from '../config/items'
import {units,worth,put,copyBag} from '../inventory/bag'
import type {Debrief} from '../gameplay/raid'
import {levelOf,type Profile,type Report} from './profile'
import {checkTasks} from './contracts'

// Clear the active launch only during settlement. Reloading a report cannot issue a second award.
export function resolveRaid(p:Profile,r:Debrief):Report|undefined{
  if(!p.active||p.active.hull!==r.hull||p.active.seed!==r.seed)return
  const success=r.outcome==='extracted',levelBefore=levelOf(p),initial=p.credits,oldXp=p.xp
  const t=p.totals,value=worth(r.bag)
  let damagedModule:string|undefined
  const blueprints:string[]=[]
  t.runs++;t.scans+=r.scans;t.travel+=Math.round(r.distance);t.opened+=r.opened
  t.robots+=r.kills;t.elites+=r.elites;t.repairs+=r.repairs
  for(const zone of r.visited)if(!t.regions.includes(zone))t.regions.push(zone)
  const health=VEHICLES[r.hull].stats.hp
  const floor=success?1:Math.ceil(health*RUN.emergencyFraction)
  const restored=Math.min(health,Math.max(floor,Math.ceil(r.hp)))
  p.hp[r.hull]=restored
  if(success){
    t.wins++;t.winStreak++;t.bestStreak=Math.max(t.bestStreak,t.winStreak)
    if(r.port&&!t.ports.includes(r.port))t.ports.push(r.port)
    t.recovered+=units(r.bag);t.value+=value;t.highest=Math.max(t.highest,value)
    if(r.event)t.event++
    for(const s of r.bag){
      const item=ITEM[s.id]
      if(item.group===0||item.group===4)t.parts+=s.qty
      if(item.group===5)t.data+=s.qty
      if(item.rarity>=3)t.epic+=s.qty
      put(p.stock,s.id,s.qty)
      if(prototypeId(s.id)&&!p.modules.includes(s.id)){
        p.modules.push(s.id);blueprints.push(s.id)
      }
    }
    if(r.finalFit){
      const fit=p.fit[r.hull]
      for(const slot of SLOTS){
        const id=r.finalFit[slot]
        if(!id){delete fit[slot];continue}
        if(p.damaged.includes(id)||!fittingFor(slot,id)||!p.modules.includes(id))continue
        fit[slot]=id
        if(!t.equipped.includes(id))t.equipped.push(id)
      }
    }
    p.spares=Math.max(0,Math.min(RUN.maxKits-RUN.starterKits,r.kits-RUN.starterKits))
    p.credits+=ECON.successBase+r.scored+(r.event?RUN.eventBonus:0)
    p.xp+=ECON.successXp+Math.floor(value*ECON.salvageXp)
  }else{
    const risk=new Rng(r.seed).fork(7081+t.runs)
    const exposed=[...new Set([...Object.values(p.active.fit),...r.usedModules??[]])]
      .filter(id=>p.modules.includes(id)&&!p.damaged.includes(id))
    if(exposed.length&&risk.chance(ECON.damageChance)){
      damagedModule=risk.pick(exposed)
      p.damaged.push(damagedModule)
      for(const h of HULLS)for(const slot of SLOTS)if(p.fit[h][slot]===damagedModule)delete p.fit[h][slot]
    }
    t.winStreak=0;p.spares=0;p.xp+=ECON.failureXp
  }
  p.xp+=r.visited.length*ECON.perZoneXp+r.kills*ECON.perBotXp
  const done=checkTasks(p)
  const report:Report={...r,bag:copyBag(r.bag),levelBefore,levelAfter:levelOf(p),xp:p.xp-oldXp,credits:p.credits-initial,
    damagedModule,tasks:done.map(c=>c.id),restored,rescued:restored>r.hp,blueprints}
  p.last=report
  delete p.active
  return report
}
