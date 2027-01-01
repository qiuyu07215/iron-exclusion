import {HULLS,VEHICLES,type Hull,type Fitting} from '../config/vehicles'
import { ECON } from '../config/rules'
import type { Zone } from '../config/map'
import type { Bag } from '../inventory/bag'
import type { Debrief, Launch } from '../gameplay/raid'
export interface Totals {
  runs:number;wins:number;opened:number;recovered:number;value:number;robots:number;elites:number
  travel:number;regions:Zone[];scans:number;event:number;epic:number;data:number;parts:number
  sales:number;equipped:string[];highest:number;ports:string[];repairs:number;winStreak:number;bestStreak:number
}
export interface Report extends Debrief {
  blueprints?:string[];damagedModule?:string
  xp:number;credits:number;tasks:string[];levelBefore:number;levelAfter:number;rescued:boolean;restored:number
}
export interface Profile {
  credits:number;xp:number;selected:Hull;unlocked:Hull[];hp:Record<Hull,number>
  damaged:string[];modules:string[];fit:Record<Hull,Fitting>;stock:Bag;spares:number
  totals:Totals;tasks:string[];last?:Report;active?:Launch
}
export function fresh():Profile {
  return {credits:ECON.startingCredits,xp:0,selected:'atlas',unlocked:['courier','atlas'],
    hp:Object.fromEntries(HULLS.map(k=>[k,VEHICLES[k].stats.hp])) as Record<Hull,number>,
    damaged:[],modules:[],fit:{courier:{},atlas:{},bastion:{},mason:{}},stock:[],spares:0,
    totals:{runs:0,wins:0,opened:0,recovered:0,value:0,robots:0,elites:0,travel:0,regions:[],scans:0,event:0,
      epic:0,data:0,parts:0,sales:0,equipped:[],highest:0,ports:[],repairs:0,winStreak:0,bestStreak:0},
    tasks:[]}
}
export function threshold(level:number) {
  const n=level-1
  return n*ECON.levelStart+ECON.levelGrowth*n*(n-1)/2
}
export function levelOf(p:Profile) {
  let level=1
  while(level<ECON.maxLevel&&threshold(level+1)<=p.xp)level++
  return level
}
export function advancement(p:Profile) {
  const level=levelOf(p),at=threshold(level),next=threshold(level+1)
  const full=level>=ECON.maxLevel
  return {level,at,next,full,fraction:full?1:(p.xp-at)/(next-at)}
}
