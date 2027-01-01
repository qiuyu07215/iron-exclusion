import {version} from '../../package.json'
import {Rng} from '../core/math'
import {VEHICLES} from '../config/vehicles'
import type {Profile} from '../progression/profile'
import {levelOf} from '../progression/profile'
import type {Settings} from '../config/settings'
import {icon,iconButton,symbol,type Icon} from './icons'
import {RUN} from '../config/rules'

function wordmark(){
  const r=new Rng(522)
  const worn:string[]=[]
  for(let i=0;i<940;i++){
    const x=r.int(0,432),y=r.int(0,100)
    worn.push(`M${x} ${y}l${r.int(1,i%13===0?13:3)} -0.37v${(r.next()*.93).toFixed(1)}h-2Z`)
  }
  const metal='M12 2h15l-3 7h15v12H18l-4 7h23v12H27v10h12v13H27v15l11-6v14L13 99V63H2V50h11V40H6v-8H0Z'
  return `<svg class="wordmark" viewBox="-3 -2 428 107" role="img" aria-label="钢铁禁区">
    <defs>
      <mask id="patina"><rect x="-5" y="-4" width="438" height="111" fill="white"/>
        <path d="${worn.join('')}" fill="#292929"/>
        <path fill="#171919" d="M-2 70L164 65 23 70ZM194 32 353 26 215 33ZM307 90 430 85 350 90Z"/>
      </mask>
      <linearGradient id="steel-type" x1="0" x2="0" y1="0" y2="1">
        <stop stop-color="#fffef3"/><stop offset="1" stop-color="#d7d9ce"/>
      </linearGradient>
    </defs>
    <g fill="url(#steel-type)" mask="url(#patina)">
      <path d="${metal}M42 5H99V89L90 98H72V85H85V18H55V98H42Z
      M57 23h11l4 13 4-13h8L78 51l6 26H74l-4-13-4 13H55l9-28Z"/>
      <g transform="translate(107)"><path d="${metal}
      M68 2H82V15H99V28H82V43H101V57H84L102 98H85L73 68 59 98H41L61 57H42V43H67V28H56L51 38H39L50 5H64L60 15H68Z"/></g>
      <g transform="translate(216)"><path d="M18 1H31V9H47V20H34L48 34V48L31 33V48H18V34L1 49V34L15 20H2V9H18Z
      M68 1H81V9H98V20H84L99 34V49L81 33V48H68V34L51 48V34L65 20H52V9H68Z
      M9 51H91V61H9ZM1 65H99V76H59V91L52 99H33V88H44V76H1ZM15 79H31L17 97H0ZM67 79H83L100 97H82Z"/></g>
      <g transform="translate(325)"><path d="M3 5H98L91 18H18V83H99L92 97H3Z
      M22 25H43L58 40 73 24H93L68 51 95 77H73L57 61 42 77H21L47 50Z"/></g>
    </g>
  </svg>`
}
const title=wordmark()
export function menu(profile:Profile|undefined,s:Settings,stored:boolean,fullscreen:boolean){
  const has=!!profile,session=!!profile?.active,vehicle=VEHICLES[profile?.selected||'atlas']
  const entries:[string,string,Icon,boolean?][]=has?
    [['continue','继续游戏','play'],['base','进入基地','garage'],['new','新建存档','plus']]:
    [['new','开始游戏','play'],['continue','继续游戏','resume',true],['base','进入基地','garage']]
  entries.push(['settings','游戏设置','settings'],['guide','操作说明','guide'],['credits','制作信息','info'])
  return `<section class="title-screen">
    <div class="title-stamp">${symbol()} <span>第 17 区</span><i></i><b>SECTOR 17</b></div>
    <div class="tools">${iconButton('mute',s.volume?'volume':'muted',s.volume?'静音':'开启音效') }${iconButton('fullscreen',fullscreen?'collapse':'expand',fullscreen?'退出全屏':'进入全屏')}</div>
    <div class="main-menu">
      <h1>${title}</h1>
      <div class="word-en"><span>IRON EXCLUSION</span><i></i><b></b></div>
      <nav class="menu-list" aria-label="主菜单">${entries.map(([action,name,ico,disabled],i)=>`
        <button data-act="${action}" class="menu-entry ${i===0?'hot':''}" ${disabled?'disabled title="建立本地存档后即可继续"':''}>
          ${icon(ico,22,i===0)}<span>${name}</span>${i===0?icon('right',22):''}
        </button>`).join('')}
      </nav>
    </div>
    <div class="title-bottom"><span class="store-state ${stored?'':'warn'}"><i></i>${stored?has?session?'已保存局内进度':'本地存档　/　LV. '+levelOf(profile):'本地单人模式':'仅本次会话'}</span><button class="manage-backup" data-act="backups">${icon('save',15)} 存档管理</button><span>V${version}</span></div>
    <div class="showcase-id"><b>${vehicle.code}</b><span>${vehicle.name}　/　${vehicle.role}</span><i></i></div>
  </section>`
}
export function modalHeader(title:string,en:string){
  return `<header class="dialog-head"><div><small>${en}</small><h2>${title}</h2></div>${iconButton('back','cross','返回')}</header>`
}
export function guide(){
  const keys=[
    ['W / S','前进 / 倒车'],['A / D','车体左转 / 右转'],['空格','制动'],['鼠标移动','独立观察 / 转动炮塔'],
    ['左键','持续发出能量脉冲'],['右键','瞄准（设置中可选按住或单击）'],['滚轮','调节镜头距离'],['C / X','车头视角 / 向后看'],
    ['R','主动充能'],['F','扫描资源和机械单位，短暂增强护盾'],['Q','使用修复组件'],['E','搜查 / 全部拾取'],
    ['Tab','背包，可拖动与丢弃'],['M','地图，点击设置标记'],['G','现场改装，试装或换件'],['Esc / F1','暂停或返回 / 操作说明']
  ]
  return `<section class="dialog guide-dialog">${modalHeader('操作说明','FIELD MANUAL　/　17')}
    <div class="guide-intro">
      <article><b>01　搜集</b><p>沿公路驶向前方补给箱。靠近按 E 搜查，再按 E 拾取。双击或拖动可转移一组。</p></article>
      <article><b>02　探索</b><p>开箱可能惊醒休眠机。按 F 扫描，按方位和距离区间搜索。瞄准时击毁目标，脉冲可穿透一次。Q 恢复耐久。</p></article>
      <article><b>03　撤离</b><p>在 ${RUN.duration/60} 分钟内进入绿色撤离区，停留 ${RUN.extractSeconds} 秒。南线关闭，按 M 选远端出口。</p></article>
    </div>
    <div class="bindings">${keys.map(([k,v])=>`<div><kbd>${k}</kbd><span>${v}</span></div>`).join('')}</div>
    <p class="hint-line">地图和改装期间倒计时继续。按 G 可装上已拥有或刚拾取的组件，点模型可选择部位。带回试制件解锁图纸，失败丢失货物和样品，35% 概率损坏一件使用过的自有模块。失去鼠标控制时点击场景可重新捕获。</p>
    <footer class="dialog-actions"><button class="primary" data-act="back">知道了 ${icon('check',17)}</button></footer>
  </section>`
}
export function settings(s:Settings){
  const slider=(key:'volume'|'sensitivity'|'fov'|'particles',name:string,min:number,max:number,suffix='%')=>`
    <label class="setting-row"><span>${name}</span><input type="range" min="${min}" max="${max}" value="${s[key]}" data-setting="${key}" style="--range:${100*(s[key]-min)/(max-min)}%"/><output>${s[key]}${suffix}</output></label>`
  const toggle=(k:'shadows'|'reticle',label:string)=>`<div class="setting-row"><span>${label}</span><button data-act="toggle" data-id="${k}" class="switch ${s[k]?'on':''}" role="switch" aria-label="${label}" aria-checked="${s[k]}"><i></i></button><output>${s[k]?'开启':'关闭'}</output></div>`
  return `<section class="dialog settings-dialog">
    ${modalHeader('游戏设置','PREFERENCES')}
    ${slider('volume','主音量',0,100)}
    ${slider('sensitivity','鼠标灵敏度',5,100)}
    <div class="setting-row"><span>右键瞄准</span><div class="segment">${['hold','toggle'].map(mode=>`<button data-act="aim-mode" data-id="${mode}" aria-pressed="${s.aimMode===mode}" class="${s.aimMode===mode?'picked':''}">${mode==='hold'?'按住瞄准':'单击切换'}</button>`).join('')}</div></div>
    ${slider('fov','驾驶视野',45,85,'°')}
    <div class="setting-row"><span>画质等级</span><div class="segment">${['流畅','均衡','精细'].map((name,i)=>`<button data-act="quality" data-id="${i}" class="${s.quality===i?'picked':''}">${name}</button>`).join('')}</div></div>
    ${toggle('shadows','实时阴影')}
    ${slider('particles','粒子数量',0,100)}
    ${toggle('reticle','准星与命中提示')}
    <footer class="dialog-actions split"><button class="quiet" data-act="defaults">${icon('reset',17)} 恢复默认</button><button class="primary" data-act="back">完成 ${icon('check',18)}</button></footer>
  </section>`
}
export function backups(p:Profile|undefined){
  return `<section class="dialog backup-dialog">${modalHeader('存档管理','LOCAL SAVE')}
    <p>更换浏览器或移动游戏文件前，可以先把进度导出到本机。备份包含基地和进行中的任务，保留本机的画面与声音设置。</p>
    <div class="backup-info">
      <div>${icon('save',26)}<div><b>${p?'LV. '+levelOf(p)+'　'+VEHICLES[p.selected].name:'暂无本地存档'}</b>
      <small>${p?(p.active?'已保存局内进度':'基地待命')+'　·　'+p.totals.runs+' 次出击　·　'+p.modules.length+' 份图纸':'可从已有的 JSON 备份恢复'}</small></div></div>
      <button class="outline" data-act="export-backup" ${p?'':'disabled'}>导出备份</button>
    </div>
    <p>导入时可以先查看进度，再决定是否替换当前存档。请只选择本游戏导出的 JSON 文件。</p>
    <input id="backup-file" type="file" hidden accept=".json,application/json">
    <footer class="dialog-actions"><button class="outline" data-act="back">返回</button>
      <button class="primary" data-act="import-backup">${icon('resume',18)} 导入备份</button></footer>
  </section>`
}
export function credits(){
  return `<section class="dialog credits-dialog">${modalHeader('制作信息','PRODUCTION')}
    <div class="credit-brand">${symbol()}<div><b>钢铁禁区</b><small>IRON EXCLUSION　/　${version}</small></div></div>
    <p>一款单人载具探索与撤离游戏。你在第 17 区驾驶回收载具，寻找工业遗物，拾取失联站点的信号。</p>
    <div class="credit-row"><span>设计与开发</span><b>Codex</b></div>
    <div class="credit-row"><span>场景与模型</span><b>Three.js · 程序化几何与材质</b></div>
    <div class="credit-row"><span>声音设计</span><b>Web Audio · 实时合成</b></div>
    <div class="credit-row"><span>构建</span><b>TypeScript · Vite</b></div>
    <footer class="dialog-actions"><button class="primary" data-act="back">返回主菜单</button></footer>
  </section>`
}
export function confirm(title:string,detail:string,action:string,danger=false){
  return `<section class="dialog confirm-dialog">${modalHeader(title,'CONFIRM')}<p>${detail}</p>
    <footer class="dialog-actions"><button class="outline" data-act="back">取消</button><button class="${danger?'danger':'primary'}" data-act="approve">${action}</button></footer></section>`
}
export function pause(){
  const list:[string,string,Icon][]=[['back','继续任务','play'],['settings','游戏设置','settings'],['guide','操作说明','guide'],['save-exit','保存并回到主菜单','save'],['abort','中止本次任务','exit']]
  return `<section class="dialog pause-dialog">${modalHeader('任务暂停','PAUSED')}
    ${list.map(([action,label,id],i)=>`<button class="${i===0?'primary':'quiet'}" data-act="${action}">${icon(id)}${label}</button>`).join('')}
    <small>已暂停任务计时与机械单位活动</small></section>`
}
