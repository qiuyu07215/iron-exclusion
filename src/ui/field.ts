import { DISTRICTS,HALF,WEATHER_NAME } from '../config/map'
import { RUN } from '../config/rules'
import {VEHICLES,MODULE_BY_ID} from '../config/vehicles'
import {clockText,dist} from '../core/math'
import {type Raid} from '../gameplay/raid'
import {OUTCOME_NAME} from '../extraction/evac'
import {units,worth} from '../inventory/bag'
import {type Report} from '../progression/profile'
import {contract} from '../progression/contracts'
import {icon,iconButton} from './icons'
import {money,numberText,slots} from './inventory'
import {modalHeader} from './menu'

export function fieldMap(r:Raid){
  const pin=r.markedArea
  const width=HALF/500
  const line=pin?(r.visited.includes(pin.id)?pin.name:'未知区域 '+pin.code)+'　·　'+(r.knowsRisk(pin)?['低','中','高'][pin.risk-1]+'风险':'风险未知')+'　·　'+Math.ceil(dist(r.p,pin))+' m':`${width} × ${width} km　/　单击地图或区域导航`
  const desc=pin&&r.visited.includes(pin.id)?pin.detail:`进入绿色撤离区后停留 ${RUN.extractSeconds} 秒。倒计时继续，靠近或扫描可获知风险。`
  return `<section class="dialog field-map">
    <div class="map-canvas"><canvas id="region" aria-label="大地图，点击设定导航点" width="1240" height="1240"></canvas>
      <div class="map-legend"><span>▲ 载具</span><span class="success">↗ 撤离</span><span class="amber">■ 物资</span><span class="warn">● 机械单位</span></div>
    </div>
    <div class="map-notes">
      ${modalHeader('第 17 工业区','SECTOR 17　/　'+WEATHER_NAME[r.spec.weather])}
      <div class="subhead"><b>任务剩余</b><strong data-countdown>${clockText(r.remaining)}</strong></div>
      <p class="region-info"><b>${line}</b>${desc}</p>
      <div class="exit-actions">${r.spec.ports.map(p=>`<button class="outline" data-act="port-marker" data-id="${p.id}">${icon('exit',17)} ${p.name} <b>${Math.ceil(dist(r.p,p))} m</b></button>`).join('')}</div>
      <button class="signal-card" data-act="signal-marker">
        <small>◆ ${r.visited.includes(r.spec.district.id)?r.spec.district.name:'信号搜索区'}　/　${r.spec.event.name}</small>
        <span>${r.signalAcquired?'密钥已回收，前往撤离区':r.spec.event.hint}</span>
        <b>${Math.ceil(dist(r.p,r.signalTarget))} m ${icon('arrow',16)}</b>
      </button>
      <div class="visited-list">${DISTRICTS.filter(d=>r.adjacent(d)).map(d=>`<button class="${r.visited.includes(d.id)?'success':''}" data-act="district-marker" data-id="${d.id}" title="${r.visited.includes(d.id)?d.detail:'进入区域以获取情报'}" aria-pressed="${pin===d}"><span>${r.visited.includes(d.id)?'✓':d.code}</span> ${r.visited.includes(d.id)?d.label:'未知区域'} ${r.knowsRisk(d)?`<i class="danger-${d.risk}">${'▮'.repeat(d.risk)}</i>`:'?'}</button>`).join('')}</div>
      <div class="map-actions"><button class="quiet" data-act="clear-marker" ${!r.marker?'disabled':''}>清除标记</button>
      <button class="primary" data-act="back">返回任务 <kbd>M</kbd></button></div>
    </div>
  </section>`
}
export function report(r:Report,review=false){
  const ok=r.outcome==='extracted',vehicle=VEHICLES[r.hull]
  const stats=[
    ['探索时间',clockText(r.time)],['搜查容器',r.opened],['探索区域',r.visited.length+' / '+DISTRICTS.length],['机械失效',r.kills],
    ['行驶距离',numberText(r.distance)+' m'],[vehicle.name+' 耐久',r.hp+' / '+vehicle.stats.hp]
  ]
  return `<section class="dialog report-dialog ${ok?'success-report':'failure-report'}">
    <header class="report-heading"><div class="outcome-icon">${icon(ok?'check':'alert',36)}</div>
      <div><small>${ok?'EXTRACTED':'MISSION ENDED'}　/　${r.seed}</small><h2>${OUTCOME_NAME[r.outcome]}</h2></div>
      <div class="reward-total"><span>${money(r.credits)}</span><b>+${numberText(r.xp)} XP</b></div>
      ${review?iconButton('back','cross','返回'):''}</header>
    <div class="stats-row">${stats.map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>
    <div class="report-columns">
      <section class="report-bag"><div class="subhead"><b>${ok?'已入库':'遗失物资'}　${units(r.bag)} 件</b>${money(worth(r.bag))}</div>
        ${r.bag.length?slots(r.bag,'store',undefined,4,4,true):'<p class="no-items">未携带物资</p>'}
      </section>
      <div class="report-goals"><div class="subhead"><b>完成任务</b><span>${r.tasks.length+(r.event&&ok?1:0)} 项</span></div>
        ${r.damagedModule?`<p class="warn">${MODULE_BY_ID.get(r.damagedModule)?.name} 损坏，请到基地改装台修复</p>`:''}
        ${(r.blueprints??[]).map(id=>`<p class="success">${icon('tune',17)} 解锁图纸　${MODULE_BY_ID.get(id)?.name}</p>`).join('')}
        ${r.event&&ok?`<p class="success">${icon('signal',17)} 回收异常信号 ${money(RUN.eventBonus)}</p>`:''}
        ${r.tasks.map(id=>{const c=contract(id);return `<p>${icon('check',17)} ${c.name}<small>+${c.xp} XP</small>${money(c.credits)}</p>`}).join('')}
        ${!r.tasks.length&&(!r.event||!ok)?'<p>暂无新完成的任务，进度已记录。</p>':''}
        ${r.levelAfter>r.levelBefore?`<div class="rank-up">等级提升　 LV. ${r.levelBefore}　→　LV. ${r.levelAfter}</div>`:''}
      </div>
    </div>
    <footer class="dialog-actions split">
      <p>${ok?'已由'+r.port+'返回基地。物资可在仓库出售。':'货物和样品丢失，仓库与图纸保留。'+(r.rescued?'基地已恢复至 '+r.restored+' 点耐久。':'')}</p>
      <button class="primary" data-act="${review?'back':'return-base'}">返回基地 ${icon('arrow',18)}</button>
    </footer>
  </section>`
}
