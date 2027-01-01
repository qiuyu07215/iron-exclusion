import {ECON,RUN} from '../config/rules'
import {HULLS, MODULE_BY_ID, SLOTS, VEHICLES, statsFor, type Hull, type Slot} from '../config/vehicles'
import {ITEM,isItem} from '../config/items'
import {quantity,take,worth} from '../inventory/bag'
import type {Launch} from '../gameplay/raid'
import {levelOf,type Profile} from '../progression/profile'

export type Transaction={ok:boolean;message:string}
const fail=(message:string):Transaction=>({ok:false,message})
const ok=(message:string):Transaction=>({ok:true,message})

export function select(p:Profile,h:Hull){
  if(p.active||!p.unlocked.includes(h))return fail('载具尚未解锁')
  p.selected=h
  return ok('当前载具　'+VEHICLES[h].name)
}
export function unlock(p:Profile,h:Hull){
  if(p.active||!HULLS.includes(h))return fail('载具不可用')
  if(p.unlocked.includes(h))return fail('已拥有这款载具')
  const v=VEHICLES[h]
  if(v.level>levelOf(p))return fail('等级不足')
  if(v.price>p.credits)return fail('信用点不足')
  p.credits-=v.price;p.unlocked.push(h);p.selected=h
  return ok('已解锁　'+v.name)
}
export function buy(p:Profile,id:string):Transaction{
  const mod=MODULE_BY_ID.get(id)
  if(p.active||!mod||mod.tier===3)return fail('试制组件需要从任务中带回')
  if(p.modules.includes(id))return fail('已拥有此模块')
  if(levelOf(p)<mod.level)return fail('等级不足')
  if(p.credits<mod.price)return fail('信用点不足')
  p.modules.push(id);p.credits-=mod.price
  return ok('已购买　'+mod.name+'　·　可在改装台安装')
}
export function equip(p:Profile,slot:Slot,id?:string):Transaction{
  if(p.active||!SLOTS.includes(slot))return fail('槽位不可用')
  const fit=p.fit[p.selected]
  if(id===undefined){
    if(!fit[slot])return fail('当前为原装模块')
    delete fit[slot]
    return ok('已恢复原装')
  }
  const mod=MODULE_BY_ID.get(id)
  if(!mod||p.damaged.includes(id)||!p.modules.includes(id)||mod.slot!==slot)return fail('无法安装此模块')
  if(fit[slot]===id)return fail('已安装此模块')
  fit[slot]=id
  if(!p.totals.equipped.includes(id))p.totals.equipped.push(id)
  return ok('已安装　'+mod.name)
}
export function moduleCost(id:string){
  return Math.ceil((MODULE_BY_ID.get(id)?.price||3000)*.2)
}
export function fixModule(p:Profile,id:string){
  if(p.active||!p.damaged.includes(id))return fail('组件不可维修')
  const cost=moduleCost(id)
  if(p.credits<cost)return fail('信用点不足')
  p.credits-=cost
  p.damaged.splice(p.damaged.indexOf(id),1)
  return ok('组件已修复，可重新安装')
}
export function buyKit(p:Profile){
  if(p.active||p.spares>=RUN.maxKits-RUN.starterKits)return fail('备用组件已装满')
  if(p.credits<ECON.kitPrice)return fail('信用点不足')
  p.credits-=ECON.kitPrice;p.spares++
  return ok('已装载 1 个备用修复组件')
}
export function sell(p:Profile,id:string,n:number){
  if(p.active||!isItem(id)||!Number.isSafeInteger(n)||n<1||n>quantity(p.stock,id))return fail('出售数量无效')
  const value=take(p.stock,id,n)*ITEM[id].value
  p.credits+=value;p.totals.sales+=value
  return ok('已出售　'+ITEM[id].name+' ×'+n+'　+'+value+' CR')
}
export function sellAll(p:Profile){
  if(p.active||!p.stock.length)return fail('仓库为空')
  const value=worth(p.stock)
  p.credits+=value;p.stock=[];p.totals.sales+=value
  return ok('已出售全部库存　+'+value+' CR')
}
export function repairCost(p:Profile,h=p.selected){
  return Math.max(0,statsFor(h,p.fit[h]).hp-p.hp[h])*ECON.repairUnit
}
export function repair(p:Profile,useParts=false){
  const h=p.selected,need=repairCost(p,h)
  if(p.active||!need)return fail('载具状态完整')
  if(useParts){
    const id=quantity(p.stock,'gel')?'gel':quantity(p.stock,'kit')?'kit':''
    if(!id)return fail('缺少修复凝胶或整备组件')
    const n=Math.min(VEHICLES[h].stats.hp-p.hp[h],id==='kit'?94:45)
    take(p.stock,id,1);p.hp[h]+=n;p.totals.repairs++
    return ok('已消耗'+ITEM[id].name+'　耐久 +'+n)
  }
  const hp=Math.min(need/ECON.repairUnit,Math.floor(p.credits/ECON.repairUnit))
  if(!hp)return fail('信用点不足，可使用基础载具')
  p.credits-=hp*ECON.repairUnit;p.hp[h]+=hp;p.totals.repairs++
  return ok('已恢复 '+hp+' 点耐久')
}
export function begin(p:Profile,seed:number):Launch|undefined{
  if(p.active||!Number.isInteger(seed)||seed<0||seed>0xffffffff)return
  const h=p.selected
  if(!p.unlocked.includes(h)||p.hp[h]<=0)return
  const launch={hull:h,seed,hp:p.hp[h],kits:RUN.starterKits+p.spares,fit:{...p.fit[h]},available:p.modules.filter(id=>!p.damaged.includes(id))}
  p.spares=0;p.active=launch
  return launch
}
