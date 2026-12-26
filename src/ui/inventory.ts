import { ITEM, FAMILIES, RARITIES, RARITY_COLORS, type Item } from '../config/items'
import { units,volume,worth,type Bag } from '../inventory/bag'
import {CACHE_NAMES,type Cache} from '../inventory/loot'

export const numberText=(n:number)=>Math.floor(n).toLocaleString('en-US')
export const money=(n:number)=>`<span class="currency"><i></i>${numberText(n)}</span>`
export function itemIcon(item:Item,cls='') {
  return `<svg class="item-svg ${cls}" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="${item.path}"/></svg>`
}
export type Source='bag'|'cache'|'store'
export interface Selection {from:Source;id:string}
export function slots(bag:Bag,source:Source,selection?:Selection,empty=12,cols=4,readonly=false) {
  const tag=readonly?'div':'button'
  const html=bag.map(s=>{
    const item=ITEM[s.id]
    const props=readonly?'':`draggable="true" data-act="select-item" data-id="${s.id}" data-from="${source}"`
    return `<${tag} class="slot ${selection?.from===source&&s.id===selection.id?'selected':''}" style="--rarity:${RARITY_COLORS[item.rarity]}" ${props} title="${item.name} · ${RARITIES[item.rarity]} · ${item.value} CR · 容量 ${item.size}">
        <span class="rarity-tick"></span>${itemIcon(item)}<span class="qty">×${s.qty}</span><span class="slot-name">${item.name}</span>
      </${tag}>`
  })
  while(html.length<empty||html.length%cols!==0)html.push(`<span data-from="${source}" class="slot blank"></span>`)
  return `<div class="slots" data-list="${source}" style="--cols:${cols}">${html.join('')}</div>`
}
export function inspection(bag:Bag,selection:Selection|undefined,store=false) {
  const s=bag.find(item=>item.id===selection?.id)
  if(!s||!selection)return `<div class="inspect empty"><span>${store?'选择仓库物资查看详情':'选择物品查看详情'}</span><small>${store?'出售后可在商店购买装备':'双击或拖动可转移物品'}</small></div>`
  const it=ITEM[s.id]
  const canTake=selection.from==='cache'
  const acts=store?`<button class="outline" data-act="sell-one">出售 1 件</button><button class="primary" data-act="sell">出售此组 ${money(it.value*s.qty)}</button>`:
    `<button class="outline" data-act="move-one">转移 1 件</button><button class="primary" data-act="move-stack">${canTake?'拾取此组':'放入容器'}</button>`
  return `<div class="inspect" style="--rarity:${RARITY_COLORS[it.rarity]}">
    <div class="inspect-item">${itemIcon(it)}<div><b>${it.name} ×${s.qty}</b><small>${RARITIES[it.rarity]}　/　${FAMILIES[it.group]}</small></div></div>
    <div class="inspect-stat"><small>单位容量</small><b>${it.size}</b></div><div class="inspect-stat"><small>单件价值</small>${money(it.value)}</div>
    <div class="actions">${acts}</div>
  </div>`
}
export function inventoryView(bag:Bag,cap:number,box?:Cache,selection?:Selection){
  const source=selection?.from==='cache'?box?.bag||[]:bag
  const full=volume(bag)>=cap
  return `<section class="dialog loot-dialog">
    <header class="dialog-head"><div><small>FIELD STORAGE　/　${box?'02':'01'}</small><h2>${box?'搜集物资':'车载背包'}</h2></div>
      <div class="actions"><button class="outline" data-act="workshop">现场改装 <kbd>G</kbd></button>
      <button class="quiet" data-act="back">返回任务 <kbd>Esc</kbd></button></div></header>
    <div class="inventory-pair">
      <section class="stash"><div class="subhead"><b>${box?CACHE_NAMES[box.kind]:'地面货袋'}</b><span>${box?units(box.bag)+' 件':'可在原地找回'}</span></div>
        ${box?slots(box.bag,'cache',selection):'<div class="empty-drop" data-list="drop">将物品拖到这里丢弃<br><small>离开后可在原地重新搜集</small></div>'}
        <div class="stash-foot">${box?money(worth(box.bag)):'<span>点击物品后也可用下方按钮移出背包</span>'}
          ${box?`<button class="primary" data-act="take-all" ${!box.bag.length?'disabled':''}>全部拾取 <kbd>E</kbd></button>`:''}
        </div>
      </section>
      <section class="stash"><div class="subhead"><b>车载背包</b><span class="${full?'amber':''}">容量 ${volume(bag)} / ${cap}</span></div>
        ${slots(bag,'bag',selection)}<div class="stash-foot">${money(worth(bag))}<button class="outline" data-act="sort-bag" ${bag.length<2?'disabled':''}>按品质整理</button></div>
      </section>
    </div>
    ${inspection(source,selection).replace('放入容器',box?'放入容器':'丢弃此组').replace('转移 1 件',box?'转移 1 件':'丢弃 1 件')}
    <footer class="hint-line">拖动换位或转移　·　双击转移一组　·　打开面板时任务暂停</footer>
  </section>`
}
