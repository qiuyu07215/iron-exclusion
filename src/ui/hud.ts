import * as T from 'three'
import type {Signal} from '../gameplay/combat'
import { BOTS } from '../config/bots'
import {marked,echoContact} from '../gameplay/contacts'
import { VEHICLES } from '../config/vehicles'
import { DISTRICTS, WEATHER_NAME, type Zone } from '../config/map'
import {RUN} from '../config/rules'
import type {Settings} from '../config/settings'
import { angleTo, clamp, clockText, dist, dist2, wrapAngle, type Point } from '../core/math'
import { groundY } from '../world/terrain'
import type { Raid } from '../gameplay/raid'
import {volume,worth} from '../inventory/bag'
import {CACHE_NAMES} from '../inventory/loot'
import {Cartography} from './cartography'
import {icon} from './icons'
import {meter} from './base'
import {numberText} from './inventory'
import {INTRO_SEED} from '../world/sortie'

function placeName(zone:Zone){return DISTRICTS.find(d=>d.id===zone)?.name??(zone==='entry'?'南线回收站':'工业区外环')}
function hudTree(run:Raid){
  const v=VEHICLES[run.p.hull]
  return `<section class="hud" aria-label="任务界面">
    <div class="hurt-edge" id="hurt"></div>
    <canvas class="hud-art" id="overlay"></canvas>
    <div class="mission-block">
      <div class="mission-area">${icon('pin',19)}<b id="zone"></b><small>${WEATHER_NAME[run.spec.weather]}</small></div>
      <div class="mission-text"><b id="objective"></b><span id="instruction"></span></div>
      <div id="field-feed" role="status"></div>
    </div>
    <div class="hud-north"><b id="bearing"></b></div>
    <section class="map-block">
      <div class="timer-strip">${icon('clock',18)}<b id="clock"></b><span>地图 <kbd>M</kbd></span></div>
      <div class="mini-wrap"><canvas width="424" height="424" id="mini" aria-label="小地图"></canvas><b>N</b></div>
      <div class="port-hint">${icon('exit',17)}<span id="port"></span><b id="port-distance"></b></div>
    </section>
    <div class="hud-bottom left-hud">
      <div class="speed"><strong id="speed"></strong><small>KM/H</small><i id="direction"></i></div>
      <div class="hud-unit">
        <div class="hud-id"><b>${v.name}</b><small>${v.code}</small></div>
        <div class="hud-row">${icon('service',16)}<span>耐久</span> <div id="hp-bar" class="stat-line"></div><b id="hp"></b></div>
        <div class="hud-row">${icon('shell',16)}<span>护盾</span><div id="shield-bar" class="stat-line"></div><b id="shield"></b></div>
      </div>
    </div>
    <div class="hud-bottom center-hud">
      <div class="center-prompt" id="prompt"></div>
      <div class="cargo-strip"><kbd>Tab</kbd> ${icon('cargo',17)} <b id="load"></b><i></i><span class="currency"><i></i><span id="value"></span></span></div>
      <div class="hotkeys"><kbd>Esc</kbd> 暂停 <kbd>G</kbd> 改装 <kbd>F1</kbd> 操作 <kbd>X</kbd> 后视</div>
    </div>
    <div class="hud-bottom right-hud">
      <div class="devices">
        <div id="repair-key"><kbd>Q</kbd> ${icon('kit',19)} <b id="kits"></b></div>
        <div id="scan-key"><kbd>F</kbd> ${icon('scan',19)} <b id="scan"></b></div>
      </div>
      <div class="pulse-unit">
        <div class="hud-row">${icon('cell',18)} <strong id="energy"></strong><small id="max-energy"> / ${run.p.stats.energy}</small><span id="energy-label">能量</span> <kbd>R</kbd></div>
        <div id="power-bar" class="stat-line"></div>
      </div>
    </div>
  </section>`
}
const compassLabel=['北','东北','东','东南','南','西南','西','西北']
export class Hud {
  private refs=new Map<string,HTMLElement>()
  private mini:HTMLCanvasElement
  private layer:HTMLCanvasElement
  private ctx:CanvasRenderingContext2D
  private elapsed=-2
  private staticTick=-2
  private impact?:{time:number;label:string;color:string}
  private precision=false
  signal(e:Signal){
    if(!e.bot)return
    const kill=e.type==='collapse',pierce=e.type==='pierce',shield=e.type==='barrier'
    if(!kill&&!pierce&&!shield&&e.type!=='spark')return
    const label=pierce?'击毁 · 贯穿':kill?'击毁':shield?(e.bot.shield?'护盾 −'+e.value:'破盾'):'−'+e.value
    this.impact={time:this.run.elapsed,label,color:kill||pierce?'#ffbd58':shield?'#72ebff':'#fff6da'}
  }
  private disabled=0
  private feedUntil=0
  private vec=new T.Vector3()
  private occupied:{x:number;y:number;w:number}[]=[]
  constructor(private root:HTMLElement,private run:Raid,private chart:Cartography){
    root.innerHTML=hudTree(run)
    for(const el of root.querySelectorAll<HTMLElement>('[id]'))this.refs.set(el.id,el)
    this.mini=this.ref('mini') as HTMLCanvasElement
    this.layer=this.ref('overlay') as HTMLCanvasElement
    this.ctx=this.layer.getContext('2d')!
    this.disabled=run.combat.kills
  }
  private ref(id:string){return this.refs.get(id)!}
  private text(id:string,t:string){
    const o=this.ref(id)
    if(o.textContent!==t)o.textContent=t
  }
  private bar(key:string,n:number,total:number){
    const v=clamp(n/total,0,1),line=this.ref(key+'-bar')
    line.style.setProperty('--fill',(v*100).toFixed(1)+'%')
    line.classList.toggle('critical',v<.24&&key==='hp')
  }
  private prompt(markup:string){
    const el=this.ref('prompt')
    if(el.dataset.last!==markup){el.innerHTML=markup;el.dataset.last=markup}
  }
  private status(yaw:number){
    const r=this.run,p=r.p,stats=p.stats,nearest=r.nearest
    this.text('zone',placeName(r.zone))
    this.text('clock',clockText(r.remaining))
    this.ref('clock').classList.toggle('warn',r.remaining<90)
    this.text('port',nearest.name);this.text('port-distance',Math.ceil(dist(p,nearest))+' m')
    this.text('hp',Math.ceil(p.hp)+' / '+stats.hp);this.bar('hp',p.hp,stats.hp)
    this.text('shield',Math.ceil(p.shield)+' / '+stats.shield);this.bar('shield',p.shield,stats.shield)
    this.text('speed',String(Math.round(Math.abs(p.velocity)*3.6)).padStart(2,'0'))
    this.text('direction',p.velocity<-.2?'R':p.velocity>.2?'D':'N')
    this.text('energy',String(Math.floor(p.energy)))
    this.text('max-energy',' / '+stats.energy)
    this.text('energy-label',p.recharge>0?'充能 '+p.recharge.toFixed(1)+' s':'能量')
    this.bar('power',p.recharge>0?stats.charge-p.recharge:p.energy,p.recharge>0?stats.charge:stats.energy)
    this.ref('power-bar').classList.toggle('charging',!!p.recharge)
    this.text('kits',p.repair>0?Math.ceil(p.repair)+'s':'×'+p.kits)
    this.text('scan',p.ping>0?Math.ceil(p.ping)+'s':'扫描')
    this.ref('scan-key').classList.toggle('active',!!p.scan)
    this.ref('repair-key').classList.toggle('active',p.kits>0&&p.hp<p.stats.hp&&!p.repair)
    this.text('load',volume(r.bag)+' / '+stats.cargo)
    this.ref('load').classList.toggle('amber',volume(r.bag)===stats.cargo)
    this.text('value',numberText(worth(r.bag)))
    const degrees=(Math.round(yaw*180/Math.PI)+360)%360
    this.text('bearing',compassLabel[Math.round(degrees/45)%8]+'　'+String(degrees).padStart(3,'0')+'°')
    const first=r.spec.seed===INTRO_SEED&&r.zone==='entry'
    const start=first&&!r.first.opened&&!r.bag.length
    const forward=Math.abs(wrapAngle(p.yaw))<.21&&Math.abs(p.x)<7.3
    let title=r.signalAcquired?'密钥已回收':r.spec.event.name
    let detail=r.signalAcquired?'到任意绿色撤离区带回密钥':r.spec.district.name+'　/　寻找异常信号舱'
    if(start){
      title='搜查入区补给'
      detail=forward&&p.z>r.first.z?'W 前进　·　靠近补给箱按 E':'靠近黄色补给箱按 E　·　M 查看地图'
    }else if(first&&r.bag.length&&!r.signalAcquired){
      title='带回物资或继续探索'
      detail=forward&&p.z<nearest.z?'S 倒车可返回南线接驳站，或继续探索':'M 查看地图　·　驶入绿色撤离区'
    }
    if(r.marker){title='前往'+(r.markedDistrict?.name??'标记点');detail='目标距离　'+Math.ceil(dist(p,r.marker))+' m'}
    if(this.disabled!==r.combat.kills){
      this.disabled=r.combat.kills;this.feedUntil=r.elapsed+4.2
      this.text('field-feed','机械失效 × '+this.disabled+'　·　可搜查残件')
    }
    this.ref('field-feed').classList.toggle('shown',r.elapsed<this.feedUntil)
    if(r.remaining<90){title='尽快撤离';detail=nearest.name+'　'+Math.ceil(dist(p,nearest))+' m'}
    if(r.evac.current){title='已进入撤离区';detail='留在绿色范围内，等待接驳'}
    this.text('objective',title);this.text('instruction',detail)
    this.ref('hurt').style.opacity=String(Math.max((p.hp/stats.hp<.24?.26:0),p.hurt*1.65))
    if(r.evac.current){
      this.prompt(`<div class="evacuating"><div>${icon('exit',21)}<b>正在撤离</b><strong>${Math.max(0,RUN.extractSeconds-r.evac.progress).toFixed(1)} s</strong></div>${meter(r.evac.progress,RUN.extractSeconds,'mint')}</div>`)
    }else if(r.nearby){
      this.prompt(`<div class="interact"><kbd>E</kbd> ${r.interactRadius>14&&dist(p,r.nearby)>14?'远程搜查':'搜查'} ${CACHE_NAMES[r.nearby.kind]} <small>${Math.ceil(dist(p,r.nearby))} m</small></div>`)
    }else if(p.recharge>0)this.prompt('<div class="interact compact">能量回路充能中</div>')
    else if(p.hp<stats.hp*.42&&p.kits&&!p.repair)this.prompt('<div class="interact compact"><kbd>Q</kbd> 使用修复组件</div>')
    else this.prompt('')
  }
  private project(p:Point,y:number,cam:T.Camera,w:number,h:number){
    this.vec.set(p.x,y,p.z).project(cam)
    return {x:(.5+.5*this.vec.x)*w,y:(.5-.5*this.vec.y)*h,front:this.vec.z<1&&this.vec.z>0}
  }
  private tag(x:number,y:number,label:string,col:string,size:number,shape:'square'|'exit'|'signal'|'enemy',bar=0,shield=0){
    const g=this.ctx
    g.font=`600 ${size}px "Bahnschrift","Microsoft YaHei",sans-serif`
    const wide=g.measureText(label).width+size*1.05
    const overlap=()=>this.occupied.some(p=>Math.abs(x-p.x)<(p.w+wide)*.53&&Math.abs(y-p.y)<size*3.03)
    if(overlap()){
      if(shape!=='enemy')return
      // Keep a nearby target readable when two machines overlap on screen.
      const top=this.root.clientHeight*.15
      for(let i=0;i<2&&overlap();i++)y-=size*3.1
      if(y<top||overlap())return
    }
    this.occupied.push({x,y,w:wide})
    g.save()
    g.translate(Math.round(x),Math.round(y))
    if(shape!=='enemy'){
      g.lineWidth=1.7;g.strokeStyle=col;g.fillStyle='#0a141be8'
      g.beginPath()
      if(shape==='exit')g.arc(0,0,size*.77,0,Math.PI*2)
      else {g.moveTo(0,-size*.66);g.lineTo(size*.66,0);g.lineTo(0,size*.66);g.lineTo(-size*.66,0);g.closePath()}
      g.fill();g.stroke()
      g.fillStyle=col
      if(shape==='square')g.fillRect(-2.25,-2.25,4.5,4.5)
      else g.fillText(shape==='exit'?'↗':'!',0,1)
    }else{
      g.fillStyle='#0b161bdf';g.fillRect(-wide*.5,-3,wide,6)
      g.fillStyle=col;g.fillRect(-wide*.5,-2,wide*bar,4)
      if(shield){g.fillStyle='#78d7fa';g.fillRect(-wide*.5,3,wide*shield,2)}
    }
    if(label){
      const dy=shape==='enemy'?-size*1.11:-size*1.83
      g.fillStyle='#071118ce';g.fillRect(-wide*.5,dy-size*.77,wide,size*1.53)
      g.fillStyle=col;g.fillText(label,0,dy+.4)
    }
    g.restore()
  }
  private overlay(camera:T.Camera,yaw:number,settings:Settings){
    const r=this.run,p=r.p,g=this.ctx,w=this.root.clientWidth,h=this.root.clientHeight
    const ratio=Math.min(1.5,window.devicePixelRatio)
    if(this.layer.width!==Math.round(w*ratio)||this.layer.height!==Math.round(h*ratio)){
      this.layer.width=Math.round(w*ratio);this.layer.height=Math.round(h*ratio)
    }
    g.setTransform(ratio,0,0,ratio,0,0)
    g.clearRect(0,0,w,h)
    const u=clamp(h/900,.78,1.32)
    const sz=Math.round(13.8*u)
    g.textBaseline='middle';g.textAlign='center'
    const degree=yaw*180/Math.PI
    const top=h*.045
    g.save();g.translate(w/2,top)
    g.fillStyle='#f7ebd2'
    g.beginPath();g.moveTo(-4,8*u);g.lineTo(4,8*u);g.lineTo(0,14*u);g.closePath();g.fill()
    const horizontal=clamp(w/440,2,4.86)
    for(let k=Math.floor(degree/5)-15;k<=Math.floor(degree/5)+15;k++){
      const dx=(k*5-degree)*horizontal,major=k%3===0
      g.fillStyle='rgba(244,248,246,'+clamp(1-Math.abs(dx)/Math.min(265*u,w*.22),0,1)+')'
      g.fillRect(dx,-2,1,major?9:5)
      if(k%9===0){
        g.font='bold '+sz+'px "Microsoft YaHei"'
        g.fillText(compassLabel[(k/9+8)%8],dx,-12*u)
      }
    }
    const hull=wrapAngle(p.yaw-yaw)
    if(Math.abs(hull)>.045){
      const x=clamp(hull*180/Math.PI*horizontal,-w*.17,w*.17)
      g.fillStyle='#80f6ef'
      g.beginPath();g.moveTo(x,7*u);g.lineTo(x-5*u,15*u);g.lineTo(x+5*u,15*u);g.fill()
    }
    const focus=r.activeHint,relative=wrapAngle(angleTo(p,focus)-yaw)
    const dotX=clamp(relative*180/Math.PI*horizontal,-Math.min(w*.18,225*u),Math.min(w*.18,225*u))
    g.fillStyle=r.marker?'#76e9ff':focus===r.nearest?'#7bffcb':'#ffba51'
    g.fillRect(dotX-2,-3,4,11)
    g.restore()
    this.occupied.length=0
    const safe=(x:number,y:number)=>y>h*.123&&y<h*.804&&x>42&&x<w-42&&(y>h*.36||x<w*.805&&x>w*.21)
    for(const port of r.spec.ports){
      const pos=this.project(port,groundY(port.x,port.z)+8,camera,w,h),d=dist(p,port)
      if(pos.front&&safe(pos.x,pos.y)&&d>RUN.extractRadius&&(d<226||r.marker&&dist2(port,r.marker)<9))
        this.tag(pos.x,pos.y,port.name+'  '+Math.round(d)+' m','#82ffca',sz,'exit')
    }
    if(r.marker&&!r.evac.current){
      const pos=this.project(r.marker,groundY(r.marker.x,r.marker.z)+4,camera,w,h)
      if(pos.front&&safe(pos.x,pos.y))this.tag(pos.x,pos.y,Math.ceil(dist(p,r.marker))+' m','#82e6ff',sz,'signal')
    }
    const visible=r.boxes.filter(b=>b.discovered&&b.bag.length&&b!==r.nearby&&dist2(p,b)<(b.kind==='signal'?228:p.scan?p.stats.scan:p.stats.passive??RUN.viewCacheRadius)**2)
    visible.sort((a,b)=>dist2(p,a)-dist2(p,b))
    for(const box of visible.slice(0,RUN.scanTags)){
      const d=Math.ceil(dist(p,box))
      const pos=this.project(box,groundY(box.x,box.z)+(box.kind==='signal'?4.6:2.68),camera,w,h)
      if(!pos.front||!safe(pos.x,pos.y))continue
      if(!p.scan&&box.kind!=='signal'&&!r.combat.nav.index.clear(p,box,.2))continue
      const classify=box.kind==='signal'||!!p.scan||!!p.stats.passive
      const label=classify?CACHE_NAMES[box.kind]+'  '+d+' m':box===r.first?d+' m':''
      this.tag(pos.x,pos.y,label,box.kind==='rare'?'#daa3ff':classify?'#ffc765':'#dcc69c',classify?sz:sz*.86,box.kind==='signal'?'signal':'square')
    }
    for(const b of r.combat.bots){
      if(!marked(p,b,r.combat.nav.index))continue
      if(!echoContact(p,b)&&b.id!==p.target&&!b.lockTime)continue
      const spec=BOTS[b.kind]
      const pos=this.project(b,groundY(b.x,b.z)+spec.lift+1.97,camera,w,h)
      if(!pos.front||!safe(pos.x,pos.y))continue
      const name=b.state==='sleep'?'休眠 · '+spec.name:spec.name
      const tint=b.state==='sleep'?'#94cfda':b.id===p.target?'#ffc376':'#ff8b6c'
      this.tag(pos.x,Math.min(pos.y,this.project(b,groundY(b.x,b.z)+spec.lift,camera,w,h).y-41*u),name+'  '+Math.ceil(dist(b,p))+' m',tint,sz*.93,'enemy',b.hp/spec.hp,b.shield/(spec.shield+12))
    }
    if(!settings.reticle)return
    g.save()
    const target=r.combat.bots[p.target]
    const pos=target&&target.state!=='offline'?this.project(target,groundY(target.x,target.z)+BOTS[target.kind].lift,camera,w,h):undefined
    const lock=pos?.front&&pos.x>26&&pos.x<w-26&&pos.y>42&&pos.y<h*.91?pos:undefined
    const x=lock?.x??w*.5,y=lock?.y??h*.5
    g.translate(x,y);g.scale(u,u)
    g.strokeStyle=lock?'#ffad52':'#f2f5eb';g.fillStyle=g.strokeStyle
    g.lineWidth=1.74;g.shadowBlur=3;g.shadowColor='#0c1114'
    g.beginPath();g.arc(0,0,2.1,0,Math.PI*2);g.fill()
    for(let i=0;i<4;i++){
      g.beginPath();g.arc(0,0,14+p.kick*23,-.45,.45);g.stroke()
      g.beginPath();g.moveTo(20,0);g.lineTo(29,0);g.stroke()
      if(p.hitConfirm){g.beginPath();g.moveTo(8,8);g.lineTo(16,16);g.stroke()}
      g.rotate(Math.PI*.5)
    }
    const lag=wrapAngle(p.upper-yaw)
    if(this.precision){
      g.lineWidth=1.4
      for(const side of [-1,1]){
        g.beginPath()
        g.moveTo(side*40,0);g.lineTo(side*105,0)
        for(let j=1;j<5;j++){
          const tick=side*(40+j*13)
          g.moveTo(tick,-3);g.lineTo(tick,3)
        }
        g.stroke()
      }
      if(lock&&target){
        g.font='bold 14px Consolas'
        g.fillText(Math.round(dist(p,target))+' m',78,21)
      }
    }
    if(p.pulse>0||p.recharge>0){
      const ready=1-(p.recharge?p.recharge/p.stats.charge:p.pulse/p.stats.cycle)
      g.strokeStyle='#81f5ee';g.lineWidth=2.6
      g.beginPath();g.arc(0,0,34,Math.PI*.75,Math.PI*(.75-.5*ready),true);g.stroke()
    }
    if(Math.abs(lag)>.015){
      g.fillStyle='#ffc263'
      g.beginPath();g.arc(clamp(lag*310,-118,118),10,3.3,0,Math.PI*2);g.fill()
    }
    if(this.impact){
      const age=r.elapsed-this.impact.time
      if(age<.62){
        g.save()
        g.globalAlpha=clamp((.62-age)*5,0,1)
        g.font='bold 17px "Microsoft YaHei"'
        g.fillStyle=this.impact.color
        g.fillText(this.impact.label,0,68-10*age)
        g.restore()
      }
    }
    if(p.hurt>0){
      g.rotate(p.impactAngle-yaw)
      g.strokeStyle='#ff5e45';g.lineWidth=4
      g.beginPath();g.arc(0,0,66,-1.88,-1.26);g.stroke()
    }
    g.restore()
  }
  draw(camera:T.Camera,yaw:number,settings:Settings,force=false,precision=false){
    this.precision=precision
    const t=this.run.elapsed
    if(force||t-this.staticTick>=.08){
      this.staticTick=t
      this.status(yaw)
      this.chart.paint(this.mini,this.run.spec,this.run,true)
    }
    if(force||t!==this.elapsed){
      this.elapsed=t
      this.overlay(camera,yaw,settings)
    }
  }
}
