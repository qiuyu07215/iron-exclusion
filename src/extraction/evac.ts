import { RUN } from '../config/rules'
import type { Port } from '../config/map'
import { dist2, type Point } from '../core/math'

export type Outcome='extracted'|'broken'|'timeout'|'abort'
export const OUTCOME_NAME:Record<Outcome,string>={extracted:'撤离成功',broken:'载具失效',timeout:'任务超时',abort:'主动中止'}
export class Evac {
  current?:Port
  progress=0
  lastTick=0
  constructor(readonly ports:Port[]){}
  step(p:Point,hp:number,remaining:number,dt:number):Outcome|undefined {
    if(hp<=0)return 'broken'
    if(remaining<=1e-7)return 'timeout'
    const area=this.ports.find(e=>dist2(e,p)<=RUN.extractRadius**2)
    if(area!==this.current){this.progress=0;this.lastTick=0}
    this.current=area
    if(!area)return
    this.progress+=dt
    if(this.progress+1e-8>=RUN.extractSeconds)return 'extracted'
  }
  nearest(p:Point) {
    return this.ports.reduce((a,b)=>dist2(a,p)<dist2(b,p)?a:b)
  }
}
