import { ALL_MODULES, MODULE_BY_ID, PAIRS, linkedPairs, PART_NAMES, SLOTS, VEHICLES, statsFor, type Slot, type Fitting, type Stats } from '../config/vehicles'
import type {Raid} from '../gameplay/raid'
import {levelOf, type Profile} from '../progression/profile'
import {quantity,volume} from '../inventory/bag'
import {withPart} from '../vehicle/fitting'
import {icon} from './icons'
import {clockText} from '../core/math'
import {moduleCost} from '../economy/base'
import {money} from './inventory'
import type {Desk} from './base'

const compare:Record<Slot,[keyof Stats,string,string][]> = {
  drive:[['speed','极速',''],['guard','防护','%']],
  shell:[['shield','护盾',''],['speed','极速','']],
  cell:[['energy','能量',''],['charge','快充',' s']],
  scan:[['scan','扫描',' m'],['cooldown','冷却',' s']],
  cargo:[['cargo','容量',''],['turn','转向',''],['magnet','磁吸增距',' m']],
  pulse:[['power','脉冲强度',''],['cycle','脉冲周期',' s']]
}
const digits=(n:number)=>Number(n.toFixed(3)).toString()
export const partName=(id?:string)=>MODULE_BY_ID.get(id||'')?.name??'原装组件'
export function previewFit(actual:Fitting,desk:Desk){
  return desk.preview===undefined?actual:withPart(actual,desk.slot,desk.preview)
}
function differences(slot:Slot,before:Stats,after:Stats) {
  return compare[slot].map(([k,name,unit])=>{
    const a=before[k]??0,b=after[k]??0
    const up=(b>a)!==['cooldown','cycle','charge'].includes(k)
    return `<div><span>${name}</span><b>${digits(a)}${unit}</b>${icon('arrow',14)}
      <strong class="${a===b?'':up?'success':'warn'}">${digits(b)}${unit}</strong></div>`
  }).join('')
}
export function workshop(p:Profile,d:Desk,r?:Raid){
  const field=!!r,fit=r?.fit??p.fit[p.selected]
  const v=VEHICLES[p.selected],slot=d.slot,trial=previewFit(fit,d)
  const id=trial[slot],part=MODULE_BY_ID.get(id||'')
  const candidate=id!==fit[slot]
  const combo=PAIRS.find(pair=>id&&pair.parts.includes(id))
  const partner=combo?.parts.find(k=>k!==id)
  const pairs=linkedPairs(trial),active=combo&&pairs.includes(combo)
  const pairHint=combo?`<p class="fit-hint pair-hint ${active?'linked':''}">
    <b>${active?(candidate?'试装联动':'已联动'):'搭配 '+partName(partner)}　·　${combo.name}</b>${combo.desc}</p>`:''
  const n=SLOTS.indexOf(slot)
  const helm=`<div class="assembly">
    <aside class="assembly-left">
      <small class="section-label">${field?'FIELD KIT':'WORKSHOP'}　/　${v.code}</small>
      <h2>${field?'现场改装':'模块工坊'}</h2>
      <div class="assembly-slots">${SLOTS.map((k,i)=>{
        const next=ALL_MODULES.find(m=>m.slot===k&&m.tier===3)
        const has=r&&next&&quantity(r.bag,next.id)&&!p.modules.includes(next.id)
        return `<button data-act="slot" data-id="${k}" class="assembly-slot ${k===slot?'active':''}" aria-pressed="${k===slot}">
          <small>0${i+1}</small>${icon(k,24)}<div><b>${PART_NAMES[k]}</b><span>${partName(fit[k])}</span></div>
          ${has?'<i>新</i>':fit[k]&&pairs.some(link=>link.parts.includes(fit[k]!))?'<i class="pair-label">联动</i>':fit[k]?icon('check',15):icon('chev',15)}
        </button>`
      }).join('')}</div>
    </aside>
    <div class="component-view" data-drag="spin" aria-label="拖动旋转，点击模型选择组件">
      <div class="work-tools">
        <button data-act="explode" aria-pressed="${d.exploded}" class="outline">${icon('tune',17)} ${d.exploded?'整车预览':'分解视图'}</button>
        <button data-act="recenter" class="outline" title="恢复角度">${icon('rotate',17)} 复位</button>
      </div>
      <div class="component-caption"><b>${candidate?'试装中':'已装配'}　·　${partName(id)}</b><span>拖动旋转　/　点击模型选择组件</span></div>
    </div>
    <aside class="assembly-right pane">
      <small class="section-label">SLOT　0${n+1}　/　06</small><h3>${PART_NAMES[slot]}</h3>
      <div class="parts-list">${[undefined,...ALL_MODULES.filter(m=>m.slot===slot)].map(m=>{
        const key=m?.id,active=fit[slot]===key,broken=!!key&&p.damaged.includes(key),own=!key||!broken&&p.modules.includes(key)
        const carried=r&&key&&quantity(r.bag,key)>0
        const available=active||own||carried
        const locked=m&&levelOf(p)<m.level
        const status=broken&&!carried?'已损坏':active?'已安装':own?'已拥有':carried?'背包中':m?.tier===3?'探索获得':locked?'LV. '+m!.level+' 解锁':field?'未携带':'商店有售'
        const row=`<button class="try-part" data-act="preview" data-id="${key??''}" aria-pressed="${key===id}" title="试装${partName(key)}">
          <small>${!m?'STD':m.tier===3?'EXP':m.tier===1?'I':'II'}</small>
          <div><b>${partName(key)}</b><span>${status}</span></div></button>`
        let action=''
        if(active)action=`<span class="mounted-flag">${icon('check',16)}</span>`
        else if(!field&&broken)action=`<button class="part-link" data-act="fix-module" data-id="${key}">修复 ${moduleCost(key!)} CR</button>`
        else if(available)action=`<button class="install-part" data-act="${key?'equip':'remove'}" data-id="${key??slot}">${key?'装上':'换回'}</button>`
        else if(!field&&m&&m.tier!==3)action=`<button class="part-link" data-act="visit-shop" data-id="${slot}" title="前往商店">${money(m.price)}${icon('chev',12)}</button>`
        return `<article class="part-row ${id===key?'previewing':''} ${m?.tier===3?'experimental':''}">${row}${action}</article>`
      }).join('')}</div>
      <div class="fit-comparison">
        <div class="compare-head"><b>${partName(id)}</b>${candidate?'<button data-act="undo-preview">取消试装</button>':'<small>当前</small>'}</div>
        <p>${part?.desc??'车架标配，随时可免费换回。'}</p>
        <div class="diff-table">${differences(slot,statsFor(p.selected,fit),statsFor(p.selected,trial))}</div>
      </div>
      ${pairHint||`<p class="fit-hint">${candidate?'试装仅供预览，点击装上或换回才会生效。':field?'失败可能损坏本局用过的自有模块。':'点选名称可试装。试制件需从禁区带回。'}</p>`}
    </aside>
    <div id="selected-anchor" aria-hidden="true"><i></i><b>0${n+1}</b></div>
  </div>`
  if(!r)return helm
  return `<section class="field-workshop">
    <header><div>${icon('tune',23)} <strong>${v.name}</strong> <small>${v.code}　/　剩余 <b data-countdown>${clockText(r.remaining)}</b></small></div>
       <div>${icon('cargo',19)} <b>${volume(r.bag)} / ${r.p.stats.cargo}</b> <small>挂载试制件 × ${r.mounted.length}</small></div></header>
    <div class="work-area">${helm}</div>
    <footer><p>更换立即生效。拆下的未解锁组件放回货舱。</p>
      <button class="primary" data-act="back">返回 <kbd>G</kbd> ${icon('arrow',17)}</button>
    </footer>
  </section>`
}
