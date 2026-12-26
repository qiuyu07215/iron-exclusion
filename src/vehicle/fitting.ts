import {MODULE_BY_ID, SLOTS, fittingFor, prototypeId, statsFor, type Fitting, type Hull, type Slot} from '../config/vehicles'
import {copyBag,put,take,volume,type Bag} from '../inventory/bag'

export type SwapResult={ok:false;message:string}|{ok:true;message:string;next:Fitting;bag:Bag}
export function withPart(current:Fitting,slot:Slot,id?:string){
  const next={...current}
  if(id)next[slot]=id
  else delete next[slot]
  return next
}
// A licensed part is virtual inventory. A found, unlicensed prototype is a physical item
// that has to be in exactly one place: hold, mounted slot or world container.
export function mountedSamples(fit:Fitting,licensed:string[]){
  return SLOTS.map(s=>fit[s]).filter((id):id is string=>!!id&&prototypeId(id)&&!licensed.includes(id))
}
export function planSwap(hull:Hull,current:Fitting,licensed:string[],contents:Bag,slot:Slot,id?:string):SwapResult {
  if(!SLOTS.includes(slot)||id&&!fittingFor(slot,id))return {ok:false,message:'组件与接口不匹配'}
  if((current[slot]||'')===(id||''))return {ok:false,message:'当前已安装'}
  const bag=copyBag(contents)
  if(id&&!licensed.includes(id)){
    if(!prototypeId(id)||!take(bag,id,1))return {ok:false,message:'需要先获得这个组件'}
  }
  const old=current[slot]
  if(old&&prototypeId(old)&&!licensed.includes(old))put(bag,old,1)
  const next=withPart(current,slot,id)
  const excess=volume(bag)-statsFor(hull,next).cargo
  if(excess>0)return {ok:false,message:'请先腾出 '+excess+' 格货舱容量'}
  return {ok:true,next,bag,message:id?'已装入　'+MODULE_BY_ID.get(id)!.name:'已换回原装组件'}
}
