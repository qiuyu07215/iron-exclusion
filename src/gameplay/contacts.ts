import { RUN } from '../config/rules'
import { dist2 } from '../core/math'
import type { Robot } from '../ai/brain'
import type { Spatial } from '../physics/spatial'
import type { Pilot } from './combat'

// A scan is a short-lived map echo. It never bypasses collision for in-world interactions.
export function echoContact(p:Pilot,b:Robot){
  return p.scan>0&&b.state!=='offline'&&dist2(p,b)<=p.stats.scan**2
}
export function recognized(p:Pilot,b:Robot){
  if(b.state==='offline')return false
  if(echoContact(p,b))return true
  if(b.state==='sleep')return false
  const d2=dist2(p,b)
  if(d2<=RUN.visualContact**2)return true
  if(d2<=RUN.recentContact**2&&b.lockTime>0)return true
  return (b.state==='attack'||b.state==='chase')&&d2<=RUN.alertContact**2
}
export function marked(p:Pilot,b:Robot,solids:Spatial){
  return echoContact(p,b)||(recognized(p,b)&&solids.clear(p,b,.32))
}
