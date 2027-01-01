import {workshop} from './workshop'
import type {Tab} from '../core/flow'
import {clamp} from '../core/math'
import { MODULES, MODULE_BY_ID, SLOTS, SLOT_NAME, VEHICLES, statsFor, type Hull,type Slot,type Stats } from '../config/vehicles'
import {ECON,RUN} from '../config/rules'
import {WEATHER_NAME} from '../config/map'
import {repairCost} from '../economy/base'
import {quantity,units,worth} from '../inventory/bag'
import {advancement,levelOf,type Profile} from '../progression/profile'
import {current,TRACKS,CONTRACTS,activeTasks} from '../progression/contracts'
import {plan} from '../world/sortie'
import {icon,iconButton,symbol,type Icon} from './icons'
import {slots,money,inspection,numberText,type Selection} from './inventory'

export interface Desk {
  hull:Hull;slot:Slot;track:number;selection?:Selection;seed:number;filter?:Slot;preview?:string;exploded:boolean
}
export function meter(value:number,max:number,tone=''){
  return `<div class="meter ${tone}"><i style="width:${clamp(value/max*100,0,100)}%"></i></div>`
}
export function heading(title:string,english:string,side=''){
  return `<div class="page-heading"><div><small class="section-label">${english}</small><h2>${title}</h2></div>${side}</div>`
}
const pages:[Exclude<Tab,'deploy'>,string][]=[
  ['garage','车库'],['warehouse','仓库'],['shop','商店'],['service','维修'],['tune','改装'],['tasks','任务']
]
function navigation(p:Profile,tab:Tab) {
  const {level,at,next,fraction,full}=advancement(p)
  return `<header class="base-nav">
    <button class="base-logo" data-act="home" title="回到主菜单">${symbol()}<b>17<span>号基地</span></b></button>
    <nav aria-label="基地功能">${pages.map(([k,label])=>`<button data-act="tab" data-id="${k}" class="nav-tab ${tab===k?'active':''}">${icon(k)}<span>${label}</span></button>`).join('')}</nav>
    <div class="account">
      <div class="level" title="${p.xp} XP"><div>LV. ${level} <small>${full?'MAX':(p.xp-at)+' / '+(next-at)}</small></div>${meter(fraction,1)}</div>
      ${money(p.credits)}
      ${iconButton('settings','settings','游戏设置')}
    </div>
  </header>`
}
const silhouettes:Record<Hull,string>={
  atlas:'M4 26h12l4-4h12l4-8h22l5 8h8l7 6-3 4H9ZM5 15h26v4H5ZM14 34h54l-4 6H20Z',
  courier:'M4 31l9-7 24-4 9-6h12l4 8 10 3 5 7H4ZM7 17l35-3v4L7 20ZM43 8h19v3H43ZM21 34h44l-5 5H25Z',
  bastion:'M2 23h19l4-11h38l5 10h9l4 10H3ZM2 14h26v6H2ZM9 34h29l-4 6H13ZM42 34h33l-4 6H46ZM41 8h16v3H41Z',
  mason:'M3 28l12-5h5l4-10h17l3 10h33v9H8ZM48 11h12v10H48ZM62 11h12v10H62ZM10 34h63l-5 6H16ZM3 13h16v4H3ZM0 8h8v3H0Z'
}
export function hullIcon(h:Hull){
  return `<svg class="vehicle-glyph" viewBox="0 0 82 48" fill="currentColor" aria-hidden="true"><path d="${silhouettes[h]}"/></svg>`
}
function carList(p:Profile,d:Desk){
  return `<div class="side-left">
    ${heading('载具车库','VEHICLE BAY　/　0'+p.unlocked.length+' · 04')}
    <div class="vehicles">${(['atlas','courier','mason','bastion'] as Hull[]).map(h=>{
      const v=VEHICLES[h],own=p.unlocked.includes(h),taken=p.selected===h
      return `<button class="vehicle-opt ${d.hull===h?'selected':''} ${own?'':'locked'}" data-act="vehicle" data-id="${h}">
        ${hullIcon(h)}<div><b>${v.name}</b><small>${v.code}　${v.role}</small></div>
        ${taken?icon('check',17):own?'':icon('lock',16)}
      </button>`
    }).join('')}</div>
  </div>`
}
const props:[keyof Stats,string,number,string][]=[
  ['hp','耐久',245,''],['speed','极速',35,''],['energy','能量',205,''],['guard','防护',32,'%'],['shield','护盾',126,''],
  ['cargo','容量',125,''],['power','脉冲',50,''],['cooldown','冷却',25,' s']
]
export function carDetails(p:Profile,h:Hull){
  const own=p.unlocked.includes(h),v=VEHICLES[h],stats=statsFor(h,p.fit[h])
  const gated=v.level>levelOf(p)
  return `<section class="pane detail-car">
    <small class="section-label">${v.code}　/　${v.role}</small>
    <h2>${v.name}</h2><p>${v.description}</p>
    <div class="stat-list">${props.map(([k,title,max,unit])=>{
      const value=k==='hp'?p.hp[h]:(stats[k]??0)
      return `<div class="stat"><label>${title}</label>${meter(value,max,k==='hp'&&value<stats.hp?'low':'')}<b class="${(stats[k]??0)>(v.stats[k]??0)?'success':''}">${value}${k==='hp'?'/'+stats.hp:unit}</b></div>`
    }).join('')}</div>
    ${own?`<div class="fittings">${SLOTS.map(k=>`<button data-act="slot-link" data-id="${k}" title="${SLOT_NAME[k]} · ${MODULE_BY_ID.get(p.fit[h][k]||'')?.name||'原装'}" class="${p.fit[h][k]?'fitted':''}">${icon(k,18)}</button>`).join('')}</div>`:
    `<button class="primary unlock" data-act="unlock" data-id="${h}" ${gated||p.credits<v.price?'disabled':''}>${gated?'LV. '+v.level+' 解锁':p.credits<v.price?'信用点不足':'解锁载具'}　${money(v.price)}</button>`}
  </section>`
}
function garage(p:Profile,d:Desk){
  return `<div class="bay">${carList(p,d)}<div class="spin-area" data-drag="spin"><span>${icon('rotate',18)} 拖动旋转载具</span></div><div class="side-right">${carDetails(p,d.hull)}</div></div>`
}
function warehouse(p:Profile,d:Desk){
  const empty=p.stock.length===0
  return `<section class="page">
    ${heading('物资仓库','STORAGE　/　'+units(p.stock)+' 件',`<div class="actions"><span>库存估值</span>${money(worth(p.stock))}<button class="outline" data-act="sort-stock" ${empty?'disabled':''}>整理</button><button class="outline" data-act="sell-all" ${empty?'disabled':''}>全部出售</button></div>`)}
    <div class="pane warehouse-pane">
      ${empty?`<div class="zero"><div>${icon('warehouse',61)}</div><h3>仓库暂无物资</h3><p>成功撤离后，车载背包中的物资会自动转入这里。</p><button class="outline" data-act="tab" data-id="deploy">出击准备 ${icon('arrow',17)}</button></div>`:
        `${slots(p.stock,'store',d.selection,24,8)}${inspection(p.stock,d.selection,true)}`}
    </div>
  </section>`
}
function shop(p:Profile,d:Desk) {
  const level=levelOf(p)
  return `<section class="page">
    ${heading('装备商店','EQUIPMENT　/　12',`<span class="secondary-text">购入后可在各载具的改装台重复使用</span>`)}
    <div class="filters">${[undefined,...SLOTS].map(k=>`<button data-act="filter" data-id="${k||'all'}" class="${d.filter===k?'active':''}">${k?SLOT_NAME[k]:'全部'}</button>`).join('')}</div>
    <div class="shop-items">${MODULES.filter(m=>!d.filter||m.slot===d.filter).sort((a,b)=>a.tier-b.tier).map(m=>{
      const owned=p.modules.includes(m.id),gated=level<m.level,poor=p.credits<m.price
      const on=p.fit[p.selected][m.slot]===m.id
      return `<article class="product ${gated?'locked':''}">
        <div class="product-icon ${m.tier===2?'high':''}">${icon(m.slot,29)}<small>${m.tier===2?'II':'I'}</small></div>
        <div class="product-copy"><h4>${m.name}</h4><p>${m.desc}</p></div>
        <div class="product-action">${owned?`<button class="outline" data-act="slot-link" data-id="${m.slot}">${p.damaged.includes(m.id)?'前往维修':on?'已装配':'前往安装'}${icon('chev',14)}</button>`:
          `<button class="outline" data-act="buy" data-id="${m.id}" ${gated||poor?'disabled':''}>
            ${gated?icon('lock',14)+' LV. '+m.level:poor?'余额不足':'购买'} ${money(m.price)}</button>`}</div>
      </article>`
    }).join('')}</div>
  </section>`
}
function service(p:Profile) {
  const h=p.selected,v=VEHICLES[h],need=repairCost(p,h),parts=quantity(p.stock,'gel')+quantity(p.stock,'kit')
  return `<div class="bay">
    <div class="side-left">${heading('维修站','MAINTENANCE')}
      <section class="pane service-pane"><small class="section-label">${v.code}　/　${v.name}</small>
        <h3>载具耐久</h3><div class="health-value">${p.hp[h]}<small> / ${v.stats.hp}</small></div>
        ${meter(p.hp[h],v.stats.hp,need?'low':'mint')}
        <p>${need?'每恢复 1 点耐久消耗 '+ECON.repairUnit+' CR，余额不足时按可支付数量恢复。':'状态完好，随时可以出击。'}</p>
        <button class="primary" data-act="repair" ${!need||p.credits<ECON.repairUnit?'disabled':''}>${!need?'无需维修':p.credits<need?'部分维修':'全部维修'} ${need?money(Math.min(need,Math.floor(p.credits/ECON.repairUnit)*ECON.repairUnit)):''}</button>
        <button class="outline" data-act="repair-part" ${!need||!parts?'disabled':''}>使用物资维修 ×${parts}</button>
        <small>优先消耗修复凝胶（+45），其次消耗整备组件（+94）。</small>
      </section>
    </div>
    <div class="spin-area" data-drag="spin"><span>${icon('rotate',18)} 拖动旋转载具</span></div>
    <div class="side-right"><section class="pane service-pane">
      <small class="section-label">FIELD SUPPLIES</small>
      <h3>携行修复组件</h3>
      <div class="kit-boxes">${Array.from({length:RUN.maxKits},(_,i)=>`<i class="${i<RUN.starterKits+p.spares?'has-kit':''}">${icon('kit',29)}</i>`).join('')}</div>
      <p>每次出击免费配发 1 件。按 Q 恢复 ${RUN.restoreHealth} 点耐久，最多携带 ${RUN.maxKits} 件。撤离后保留未使用的备用组件。</p>
      <button class="primary" data-act="buy-kit" ${p.spares+RUN.starterKits>=RUN.maxKits||p.credits<ECON.kitPrice?'disabled':''}>${p.spares+RUN.starterKits>=RUN.maxKits?'已装满':'购买 1 件'} ${money(ECON.kitPrice)}</button>
    </section></div>
  </div>`
}
function tune(p:Profile,d:Desk){return workshop(p,d)}
function tasks(p:Profile,d:Desk) {
  const track=d.track,opened=current(p,track)
  return `<section class="page task-page">
    ${heading('基地任务','CONTRACTS　/　'+p.tasks.length+' · '+CONTRACTS.length,'<span class="secondary-text">三条任务线独立推进，达成后自动结算。</span>')}
    <div class="task-grid">
      <div class="task-tracks">${TRACKS.map((name,i)=>{
        const item=current(p,i)
        return `<button class="task-track ${track===i?'selected':''}" data-act="track" data-id="${i}">
          <div>${icon((['map','warehouse','tune'] as Icon[])[i],26)}<b>${name}</b></div>
          <small>${item?item.name:'全部完成'}</small>${meter(CONTRACTS.filter(c=>c.track===i&&p.tasks.includes(c.id)).length,CONTRACTS.filter(c=>c.track===i).length)}
        </button>`
      }).join('')}
      <div class="task-career"><span>成功撤离　<b>${p.totals.wins} / ${p.totals.runs}</b></span><span>累计回收　<b>${numberText(p.totals.recovered)} 件</b></span></div>
      </div>
      <section class="pane task-list">${CONTRACTS.filter(c=>c.track===track).map((c,i)=>{
        const done=p.tasks.includes(c.id),active=c===opened
        return `<div class="contract ${done?'done':active?'available':'locked'}">
          <div class="step-n">${done?icon('check',20):active?'0'+(i+1):icon('lock',17)}</div>
          <div class="task-name"><b>${c.name}</b><p>${c.desc}</p></div>
          <div class="progress-count">${done?'已完成':active?Math.min(c.read(p),c.goal)+' / '+c.goal:'待解锁'}${active?meter(c.read(p),c.goal):''}</div>
          <div class="rewards">${money(c.credits)}<small>+ ${c.xp} XP</small></div>
        </div>`
      }).join('')}</section>
    </div>
  </section>`
}
function deploy(p:Profile,d:Desk) {
  const h=p.selected,stats=statsFor(h,p.fit[h]),spec=plan(d.seed),low=p.hp[h]<stats.hp*.5
  return `<section class="deployment">
    <div class="deploy-info">
      ${heading('出击准备','DEPLOYMENT　/　17')}
      <section class="pane checklist">
        <div class="subhead"><div>${hullIcon(h)}<b>${VEHICLES[h].name}</b> <small>${VEHICLES[h].code}</small></div><button class="quiet" data-act="tab" data-id="garage">更换载具 ${icon('chev',15)}</button></div>
        <div class="status-pair"><span class="${low?'warn':''}">耐久 ${p.hp[h]}/${stats.hp}</span><span>货舱 ${stats.cargo}</span><span>修复组件 ×${p.spares+1}</span></div>
        ${low?'<button class="quiet amber" data-act="tab" data-id="service">耐久偏低，前往维修站</button>':''}
        <div class="loadout-list">${SLOTS.map(k=>`<button data-act="slot-link" data-id="${k}">${icon(k,17)}${MODULE_BY_ID.get(p.fit[h][k]||'')?.name||'原装'+SLOT_NAME[k]}</button>`).join('')}</div>
      </section>
      <section class="pane briefing">
        <small class="section-label">区域事件　/　位置待查</small>
        <h3>${icon('signal',20)} ${spec.event.name}</h3>
        <p>${spec.event.hint} 撤离奖励 ${money(RUN.eventBonus)}。失败有 35% 概率损坏一件用过的模块。</p>
        <div class="mini-goals">${activeTasks(p).map(c=>`<div>${icon('tasks',16)}<span>${c.desc}</span><b>${c.read(p)}/${c.goal}</b></div>`).join('')}</div>
      </section>
      <div class="seed-line"><label for="seed">地图种子</label><input id="seed" type="number" min="0" max="4294967295" value="${d.seed}" step="1" aria-label="地图种子"/>
      ${iconButton('shuffle','shuffle','随机种子')}</div>
    </div>
    <div class="deploy-map"><div class="subhead"><b>第 17 工业区</b><span>${WEATHER_NAME[spec.weather]}　/　${RUN.duration/60} 分钟　/　${spec.ports.length} 处撤离点</span></div>
      <canvas id="brief-map" width="1080" height="1080" aria-label="出击地图"></canvas>
      <div class="map-legend"><span>▲ 进入点</span><span class="success">↗ 撤离点</span><span class="amber">◆ 特殊信号</span></div>
    </div>
  </section>`
}
export function base(p:Profile,tab:Tab,d:Desk) {
  const atBay=['garage','service','tune'].includes(tab),ready=tab==='deploy'
  const view={garage,warehouse,shop,service,tune,tasks,deploy}[tab](p,d)
  return `<section class="base-screen ${atBay?'is-bay':''}">
    ${navigation(p,tab)}
    <div class="base-content">${view}</div>
    <footer class="base-foot">
      <div class="actions"><button class="quiet" data-act="${tab==='garage'?'home':'tab'}" data-id="garage">${icon('left',17)} ${tab==='garage'?'主菜单':'回车库'}</button>
      <button class="quiet" data-act="guide">${icon('guide',17)} 操作说明</button>
      ${p.last?'<button class="quiet" data-act="last">上次结算</button>':''}</div>
      <div class="foot-ready"><div class="selected-mini"><small>当前载具</small><b>${VEHICLES[p.selected].code}　${VEHICLES[p.selected].name}</b></div>
      <button class="primary wide" data-act="${ready?'launch':'tab'}" data-id="deploy">${ready?'开始任务':'出击准备'} ${icon('right',22)}</button></div>
    </footer>
  </section>`
}
