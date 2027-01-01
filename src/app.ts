import {Flow,type Overlay,type Tab} from './core/flow'
import {FixedLoop} from './core/loop'
import {Input} from './core/input'
import {Session,randomSeed} from './core/session'
import {clockText,dist,angleTo,wrapAngle} from './core/math'
import {DEFAULTS,type Settings} from './config/settings'
import {MODULE_BY_ID,VEHICLES,SLOTS,prototypeId,type Hull,type Slot} from './config/vehicles'
import {RUN} from './config/rules'
import {DISTRICTS} from './config/map'
import * as economy from './economy/base'
import {checkTasks} from './progression/contracts'
import {SaveStore} from './save/store'
import {downloadBackup,readBackup,MAX_BACKUP_BYTES} from './save/backup'
import {levelOf} from './progression/profile'
import {quantity,worth} from './inventory/bag'
import {Display} from './render/display'
import {Sound} from './audio/sound'
import {base,type Desk} from './ui/base'
import {pointOnMap} from './ui/cartography'
import {inventoryView,numberText,type Source,type Selection} from './ui/inventory'
import {menu,settings,guide,credits,pause,confirm,backups} from './ui/menu'
import {fieldMap,report} from './ui/field'
import {StorageActions} from './ui/storageActions'
import {workshop} from './ui/workshop'
import {gestures} from './ui/gestures'

interface Question {title:string;detail:string;label:string;yes:()=>void;danger:boolean}
export class Game {
  private readonly app=document.getElementById('app')!
  private readonly modal=document.getElementById('modal')!
  private readonly toast=document.getElementById('notice')!
  private readonly canvas=document.querySelector<HTMLCanvasElement>('#world')!
  private readonly session=new Session(new SaveStore())
  private readonly flow:Flow=this.session.flow
  private readonly desk:Desk={hull:this.session.profile?.selected||'atlas',slot:'drive',seed:this.session.seed,track:0,exploded:true}
  private readonly sound=new Sound()
  private readonly loop=new FixedLoop()
  private readonly display=new Display(this.canvas,this.app,this.session,this.desk)
  private readonly inventory=new StorageActions(this.session,this.desk,()=>this.paint(),s=>this.notice(s),()=>this.back(),()=>this.sound.cue('pick'))
  private readonly input:Input
  private question?:Question
  private last=performance.now()
  private lastAuto=0
  private lastEvac=-1
  private previousVolume=45
  private timeout=0
  private running=true
  private loading=false
  constructor(){
    this.input=new Input(this.canvas,()=>this.flow.live,key=>this.key(key),()=>this.blur())
    gestures(this)
    document.addEventListener('pointerdown',()=>this.sound.start(),{capture:true})
    document.addEventListener('keydown',()=>this.sound.start(),{capture:true})
    document.addEventListener('fullscreenchange',()=>{if(this.flow.screen==='menu')this.paint()})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden){this.saveOnExit();this.sound.environment(false,undefined)}
      this.last=performance.now()
    })
    window.addEventListener('pagehide',()=>this.saveOnExit())
    window.addEventListener('beforeunload',()=>this.saveOnExit())
    this.canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.running=false;this.saveOnExit()
      this.input.release();this.sound.environment(false,undefined)
      this.notice('图形上下文暂时丢失，正在等待浏览器恢复…',60000)
    })
    this.canvas.addEventListener('webglcontextrestored',()=>location.reload())
    this.applySettings(false)
    this.paint()
    const status=this.session.store.status
    if(status==='unavailable')this.notice('浏览器存储不可用，本次会话结束后无法保留进度。',6500)
    if(status==='backup')this.notice('主存档异常，已读取上一份本地备份。',5500)
    if(status==='damaged')this.notice('存档和备份无法读取。开始游戏前会询问是否重建。',6100)
    if(status==='newer')this.notice('存档来自较新版本。请使用对应版本，或手动确认后重建。',6500)
    if(status==='recovered')this.notice('任务快照不可用，已恢复基地进度。',5500)
    this.last=performance.now()
    requestAnimationFrame(this.frame)
  }
  private saveOnExit(){if(this.session.run)this.session.persist()}
  private notice(text:string,ms=2200){
    window.clearTimeout(this.timeout)
    this.toast.textContent=text;this.toast.classList.add('shown')
    this.timeout=window.setTimeout(()=>this.toast.classList.remove('shown'),ms)
  }
  private blankNotice(){window.clearTimeout(this.timeout);this.toast.classList.remove('shown')}
  private applySettings(save=true){
    const {settings:s,store}=this.session
    this.sound.setVolume(s.volume)
    this.input.sensitivity=s.sensitivity
    this.input.aimMode=s.aimMode
    if(save)store.setPrefs(s)
  }
  private paint(){
    const s=this.session,f=this.flow,p=s.profile
    if(!f.live){
      this.input.release()
      s.run?.combat.cancelTrigger()
    }
    this.sound.environment(!document.hidden&&!f.top,s.run?.spec.weather,s.run?.p.velocity)
    this.canvas.style.cursor=f.live?'none':'default'
    const scroller=this.app.querySelector('.base-content'),same=scroller?.getAttribute('data-tab')===f.tab
    const scroll=same?scroller!.scrollTop:0
    if(f.screen==='menu'){
      this.app.innerHTML=menu(p,s.settings,s.store.status!=='unavailable',!!document.fullscreenElement)
    }else if(f.screen==='base'&&p){
      this.desk.seed=s.seed
      this.app.innerHTML=base(p,f.tab,this.desk)
      const panel=this.app.querySelector('.base-content')!
      panel.setAttribute('data-tab',f.tab);panel.scrollTop=scroll
    }else if(f.screen==='results')this.app.replaceChildren()
    const slotScroll=this.modal.querySelector('[data-list="bag"]')?.scrollTop||0
    this.modal.innerHTML=this.overlay(f.top)
    this.display.sync()
    if(f.tab==='deploy')this.display.preview()
    const bag=this.modal.querySelector('[data-list="bag"]')
    if(bag)bag.scrollTop=slotScroll
    if(f.top==='map')this.display.region()
    if(this.modal.firstElementChild)this.modal.firstElementChild.setAttribute('role','dialog')
    this.app.inert=!!this.modal.firstElementChild
    if(!f.planning)this.last=performance.now()
    this.loop.reset()
  }
  private overlay(top:Overlay|undefined){
    const s=this.session
    switch(top){
      case 'pause':return pause()
      case 'guide':return guide()
      case 'credits':return credits()
      case 'backups':return backups(s.profile)
      case 'settings':return settings(s.settings)
      case 'map':return s.run?fieldMap(s.run):''
      case 'workshop':return s.run&&s.profile?workshop(s.profile,this.desk,s.run):''
      case 'inventory':case 'loot':
        return s.run?inventoryView(s.run.bag,s.run.p.stats.cargo,s.box,this.inventory.selected):''
      case 'confirm':{
        const q=this.question!
        return confirm(q.title,q.detail,q.label,q.danger)
      }
      case 'report':return s.last?report(s.last,true):''
      default:return this.flow.screen==='results'&&s.last?report(s.last):''
    }
  }
  private ask(title:string,detail:string,label:string,yes:()=>void,danger=false){
    this.question={title,detail,label,yes,danger}
    this.open('confirm')
  }
  private open(overlay:Overlay){
    if(overlay==='map'||overlay==='guide'||overlay==='settings')this.blankNotice()
    this.flow.open(overlay)
    if(this.session.run)this.session.persist()
    this.paint()
  }
  private back(){
    const f=this.flow,s=this.session
    if(f.top==='loot'||f.top==='inventory'){s.box=undefined;this.inventory.reset();s.persist()}
    if(f.planning)s.persist()
    if(f.top==='workshop'){
      this.desk.preview=undefined
      if(s.run&&s.box&&s.run.nearby!==s.box){
        f.back()
        s.box=undefined;this.inventory.reset()
      }
    }
    if(f.top==='confirm')this.question=undefined
    if(!f.top&&f.screen==='base'&&f.tab!=='garage'){this.tab('garage');return}
    if(!f.top&&f.screen==='results'){this.goBase();return}
    f.back();this.paint()
    if(f.live)this.input.capture()
  }
  private blur(){
    if(this.flow.live)this.open('pause')
  }
  private goBase(){
    const s=this.session
    if(s.saved){
      this.ask('有进行中的任务','返回基地将中止该任务，损失本局物资，并有 35% 概率损坏一件用过的模块。取消后可从主菜单继续任务。','中止并结算',()=>{
        s.resume();this.end(true)
      },true)
      return
    }
    if(!s.profile){this.newCareer();return}
    s.openBase();this.desk.hull=s.profile.selected;this.inventory.reset();this.paint()
  }
  private async importBackup(input:HTMLInputElement){
    const file=input.files?.[0]
    input.value=''
    if(!file)return
    if(file.size>MAX_BACKUP_BYTES){this.notice('文件超过 2 MB，请选择游戏导出的备份。',4300);return}
    const text=await file.text().catch(()=>'')
    if(this.flow.top!=='backups'||!input.isConnected)return
    const data=readBackup(text)
    if(!data){this.notice('无法读取此备份，原进度未更改。',4300);return}
    const s=this.session,p=data.profile
    const replacing=!!s.profile||s.store.status==='newer'||s.store.status==='damaged'
    const detail='LV. '+levelOf(p)+' · '+VEHICLES[p.selected].name+' · '+numberText(p.credits)+' CR · '+
      p.totals.runs+' 次出击 · '+p.modules.length+' 份图纸。'+
      (data.snapshot?'含进行中的任务，种子 '+data.snapshot.launch.seed+'。':'载具在基地。')+
      (replacing?'确认后将覆盖现有存档和本地回退副本，请先导出需要保留的进度。':'确认后将在本机保存这份进度。')
    this.blankNotice()
    this.ask('导入存档',detail,replacing?'确认替换':'确认导入',()=>{
      const installed=s.restoreBackup(data)
      if(installed){
        this.desk.hull=p.selected;this.desk.track=0;this.desk.slot='drive';this.desk.preview=undefined
        this.desk.selection=undefined;this.desk.filter=undefined;this.inventory.reset()
      }
      this.paint()
      this.notice(installed?'备份已导入，可选择继续游戏。':'无法写入本地存档，原进度未更改。',4100)
    },replacing)
  }
  private newCareer(){
    const create=()=>{
      this.session.makeCareer();this.desk.hull='atlas';this.desk.filter=undefined;this.desk.slot='drive'
      this.desk.track=0;this.inventory.reset()
      this.paint();this.sound.cue('open')
      if(this.session.store.status==='unavailable')this.notice('当前无法写入存档，进度仅在本页有效。',6000)
    }
    const s=this.session
    if(s.profile||s.store.status==='damaged'||s.store.status==='newer'){
      this.ask('重建本地存档','此操作将覆盖原有的基地、仓库和任务进度，无法撤销。','确定重建',create,true)
    }else create()
  }
  private fieldWorkshop(){
    const s=this.session,r=s.run
    if(!r)return
    if(this.flow.top==='workshop'){this.back();return}
    if(this.flow.top&&!['inventory','loot','pause'].includes(this.flow.top))return
    const selected=this.inventory.selected
    const item=selected?.from==='bag'&&prototypeId(selected.id)?selected.id:
      r.bag.find(b=>prototypeId(b.id)&&!r.licensed.includes(b.id))?.id
    this.desk.preview=item
    if(item)this.desk.slot=MODULE_BY_ID.get(item)!.slot
    this.blankNotice()
    this.open('workshop')
  }
  inspectPart(x:number,y:number){
    const slot=this.display.pick(x,y)
    if(slot){
      this.desk.slot=slot;this.desk.preview=undefined;this.paint()
      this.sound.cue('button')
    }
  }
  private tab(tab:Tab){
    const p=this.session.profile
    if(!p||p.active)return
    this.desk.hull=p.selected
    this.desk.preview=undefined
    if(tab==='shop')this.desk.filter=undefined
    if(tab==='warehouse'&&p.stock.length)this.desk.selection={from:'store',id:p.stock[0].id}
    else this.desk.selection=undefined
    this.session.openBase(tab);this.paint()
  }
  private enter(resume=false){
    if(this.loading)return
    if(!resume){
      const field=document.querySelector<HTMLInputElement>('#seed')
      if(field)this.seed(field)
    }
    if(this.display.needsTerrain){
      // Paint the curtain before creating geometry. No raid time or player input is consumed here.
      this.loading=true;this.blankNotice();this.app.inert=true
      this.modal.innerHTML='<div class="arrival" role="status"><small>SECTOR 17　 /　 IRON EXCLUSION</small><h2>'+
        (resume?'正在恢复任务':'正在进入禁区')+'</h2><div></div><p>按 G 更换车载组件。试制件装在车上也能带回基地。</p></div>'
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        this.loading=false;this.app.inert=false
        this.modal.replaceChildren()
        this.deploy(resume)
      }))
    }else this.deploy(resume)
  }
  private deploy(resume:boolean){
    const s=this.session
    const run=resume?s.resume():s.launch()
    if(!run){this.notice('请先在基地选择可用载具');return}
    this.blankNotice();this.inventory.reset()
    this.input.center(resume?run.p.upper:run.p.yaw);this.input.zoom=13
    this.lastAuto=run.spent;this.lastEvac=-1
    this.paint()
    this.input.capture()
    this.sound.cue('start')
    if(s.store.status==='unavailable')this.notice('本机存储不可用，离开页面会失去进度。',4000)
  }
  private end(abort=false){
    const report=this.session.finish(abort?'abort':undefined)
    if(!report)return
    this.desk.hull=report.hull
    this.blankNotice()
    this.input.release()
    this.sound.cue(report.outcome==='extracted'?'success':'lost')
    this.paint()
    if(this.session.store.status==='unavailable')this.notice('结算完成，但本地写入失败。本次进度只在当前页面保留。',6300)
  }
  private key(key:string){
    if(this.loading)return
    const s=this.session,f=this.flow,r=s.run
    if(key==='Escape'){
      if(f.live)this.open('pause')
      else if(f.screen!=='menu'||f.top)this.back()
      return
    }
    if(key==='F1'){
      if(f.top==='guide')this.back()
      else if(!f.top||f.top==='pause')this.open('guide')
      return
    }
    if(!r)return
    if(key==='KeyG'){this.fieldWorkshop();return}
    if(!f.live){
      if((f.top==='inventory'||f.top==='loot')&&key==='Tab'||f.top==='map'&&key==='KeyM')this.back()
      else if(f.top==='loot'&&key==='KeyE')this.inventory.all()
      return
    }
    switch(key){
      case 'KeyC':this.input.center(r.p.yaw);break
      case 'KeyX':this.input.center(wrapAngle(r.p.yaw+Math.PI));break
      case 'KeyM':this.open('map');break
      case 'KeyR':
        if(!r.combat.charge())this.notice(r.p.recharge?'正在充能':'能量已满',1000)
        break
      case 'KeyE':{
        const box=r.open()
        if(box){s.box=box;this.inventory.reset();this.sound.cue('open');this.open('loot')}
        else this.notice('靠近物资箱或机械残件后按 E',1400)
        break
      }
      case 'Tab':s.box=undefined;this.inventory.reset();this.open('inventory');break
      case 'KeyQ':
        if(!r.repair())this.notice(!r.p.kits?'修复组件已耗尽':r.p.repair>0?'修复组件冷却中':'当前耐久已满',1300)
        else this.notice('已使用修复组件')
        break
      case 'KeyF':
        if(!r.scan())this.notice('扫描冷却还剩 '+Math.ceil(r.p.ping)+' 秒',1200)
        break
    }
  }
  private transaction(tx:economy.Transaction){
    const s=this.session,p=s.profile!
    if(!tx.ok){this.notice(tx.message);this.sound.cue('no');return}
    const tasks=checkTasks(p)
    this.desk.hull=p.selected
    if(this.desk.selection&&!quantity(p.stock,this.desk.selection.id))this.desk.selection=p.stock.length?{from:'store',id:p.stock[0].id}:undefined
    const saved=s.persist()
    this.paint()
    this.notice(saved?tx.message+(tasks.length?'　·　完成任务「'+tasks[0].name+'」':''):'本地存档写入失败，当前进度仅在本页有效。',saved?2100:5600)
    this.sound.cue('buy')
  }
  private baseAction(act:string,id:string){
    const p=this.session.profile
    if(!p||this.flow.screen!=='base')return
    const hull=id as Hull,slot=id as Slot
    const tx=(action:economy.Transaction)=>this.transaction(action)
    switch(act){
      case 'vehicle':
        if(!VEHICLES[hull])return
        this.desk.hull=hull
        if(p.unlocked.includes(hull)){economy.select(p,hull);this.session.persist()}
        this.paint();break
      case 'unlock':tx(economy.unlock(p,hull));break
      case 'fix-module':tx(economy.fixModule(p,id));break
      case 'repair':tx(economy.repair(p));break
      case 'repair-part':tx(economy.repair(p,true));break
      case 'buy-kit':tx(economy.buyKit(p));break
      case 'buy':tx(economy.buy(p,id));break
      case 'filter':this.desk.filter=id==='all'?undefined:slot;this.paint();break
      case 'slot-link':this.desk.slot=slot;this.tab('tune');break
      case 'visit-shop':this.desk.filter=slot;this.session.openBase('shop');this.paint();break
      case 'track':this.desk.track=Number(id);this.paint();break
      case 'sort-stock':this.inventory.sort('store');break
      case 'sell':case 'sell-one':{
        const choice=this.desk.selection
        if(choice)tx(economy.sell(p,choice.id,act==='sell-one'?1:quantity(p.stock,choice.id)))
        break
      }
      case 'sell-all':
        this.ask('出售全部物资','将仓库中的全部物资兑换为 '+numberText(worth(p.stock))+' CR。此操作也会出售可用于维修的物资，已完成的任务进度不受影响。','确认出售',()=>tx(economy.sellAll(p)))
        break
      case 'shuffle':this.session.setSeed(randomSeed());this.paint();break
      case 'launch':this.enter();break
    }
  }
  action(act:string,id:string,el:HTMLElement){
    const s=this.session,f=this.flow
    if(act!=='select-item')this.sound.cue('button')
    switch(act){
      case 'approve':{
        const q=this.question;this.question=undefined;f.back();q?.yes();break
      }
      case 'backups':
        if(f.screen==='menu'){this.blankNotice();this.open('backups')}
        break
      case 'export-backup':
        if(f.top==='backups'&&s.profile){
          try{
            const started=downloadBackup({profile:s.profile,snapshot:s.saved})
            this.notice(started?'已请求下载备份，请在浏览器中查看。':'当前进度无法导出，请检查存档。',3500)
          }catch{this.notice('下载未启动，请检查浏览器的下载权限。',4300)}
        }
        break
      case 'import-backup':{
        const input=this.modal.querySelector<HTMLInputElement>('#backup-file')
        if(f.top==='backups'&&input){
          input.onchange=()=>{void this.importBackup(input)}
          input.click()
        }
        break
      }
      case 'new':this.newCareer();break
      case 'continue':if(s.saved)this.enter(true);else this.goBase();break
      case 'base':case 'return-base':this.goBase();break
      case 'home':f.goto('menu');this.paint();break
      case 'tab':this.tab(id as Tab);break
      case 'settings':case 'guide':case 'credits':this.open(act);break
      case 'workshop':this.fieldWorkshop();break
      case 'slot':
        if(!SLOTS.includes(id as Slot))return
        this.desk.slot=id as Slot;this.desk.preview=undefined;this.paint();break
      case 'preview':this.desk.preview=id;this.paint();break
      case 'explode':this.desk.exploded=!this.desk.exploded;this.paint();break
      case 'recenter':this.display.recenter();break
      case 'undo-preview':this.desk.preview=undefined;this.paint();break
      case 'equip':case 'remove':{
        const part=act==='equip'?id:undefined,slot=part?MODULE_BY_ID.get(part)?.slot:id as Slot
        if(!s.profile||!slot||slot!==this.desk.slot)return
        if(s.run&&f.top==='workshop'){
          const tx=s.run.swap(slot,part)
          if(!tx.ok){this.notice(tx.message);this.sound.cue('no');return}
          this.inventory.reset();this.desk.preview=undefined
          const saved=s.persist()
          this.paint();this.sound.cue('buy')
          this.notice(saved?tx.message:'改装已生效，本地存档写入失败')
        }else if(!s.run&&f.screen==='base'&&f.tab==='tune'){
          this.desk.preview=undefined;this.transaction(economy.equip(s.profile,slot,part))
        }
        break
      }
      case 'last':if(s.last)this.open('report');break
      case 'back':this.back();break
      case 'save-exit':
        if(!s.persist()){
          this.notice('无法保存局内进度，请继续当前任务或在此页面内返回菜单。',4000)
          this.ask('存储不可用','仍可在本页主菜单中继续本局。关闭或刷新页面将丢失当前会话。','返回主菜单',()=>{s.suspend();this.paint()})
        }else{s.suspend();this.paint();this.notice('局内进度已保存')}
        break
      case 'abort':this.ask('中止本次任务','货物、样品和备用组件将丢失，35% 概率损坏一件本局用过的自有模块。','确认中止',()=>this.end(true),true);break
      case 'mute':
        if(s.settings.volume>0){this.previousVolume=s.settings.volume;s.settings.volume=0}
        else s.settings.volume=this.previousVolume
        this.applySettings();this.paint()
        if(s.settings.volume)this.sound.cue('open')
        break
      case 'fullscreen':{
        const promise=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.()
        if(promise)void promise.catch(()=>this.notice('当前浏览器未允许全屏，可按 F11 切换。'))
        else this.notice('请按 F11 切换全屏')
        break
      }
      case 'toggle':
        if(id==='shadows'||id==='reticle')s.settings[id]=!s.settings[id]
        this.applySettings();this.display.setQuality();this.paint();break
      case 'aim-mode':
        s.settings.aimMode=id==='toggle'?'toggle':'hold'
        this.applySettings();this.paint();break
      case 'quality':
        s.settings.quality=Number(id) as Settings['quality'];this.applySettings();this.display.setQuality();this.paint();break
      case 'defaults':s.settings={...DEFAULTS};this.applySettings();this.display.setQuality();this.paint();break
      case 'select-item':this.inventory.select(el.dataset.from as Source,id);break
      case 'move-one':case 'move-stack':this.inventory.transfer(act);break
      case 'take-all':this.inventory.all();break
      case 'sort-bag':this.inventory.sort('bag');break
      case 'clear-marker':case 'port-marker':case 'signal-marker':case 'district-marker':{
        const r=s.run
        if(!r)return
        const pt=act==='signal-marker'?r.signalTarget:act==='district-marker'?DISTRICTS.find(d=>d.id===id):r.spec.ports.find(port=>port.id===id)
        r.marker=pt?{x:pt.x,z:pt.z,name:'导航标记'}:undefined
        this.paint()
        break
      }
      default:this.baseAction(act,id)
    }
  }
  drag(from:Selection,to:Source|'drop',target:string){this.inventory.drag(from,to,target)}
  spin(delta:number){this.display.spin(delta)}
  changeSetting(el:HTMLInputElement){
    const k=el.dataset.setting as 'sensitivity'|'particles'|'fov'|'volume',v=el.valueAsNumber
    this.session.settings[k]=v
    el.style.setProperty('--range',String((v-Number(el.min))/(Number(el.max)-Number(el.min))*100)+'%')
    el.parentElement!.querySelector('output')!.textContent=v+(k==='fov'?'°':'%')
    this.applySettings()
    if(k==='volume')this.sound.cue('button')
  }
  seed(input:HTMLInputElement){
    if(Number.isFinite(input.valueAsNumber))this.session.setSeed(input.valueAsNumber)
    input.value=String(this.session.seed)
    if(this.desk.seed===this.session.seed)return
    this.desk.seed=this.session.seed
    const p=this.session.profile
    if(!p)return
    // Update the briefing in place so blurring the seed field cannot swallow a launch click.
    const temp=document.createElement('div')
    temp.innerHTML=base(p,'deploy',this.desk)
    for(const selector of ['.briefing','.deploy-map .subhead']){
      this.app.querySelector(selector)?.replaceWith(temp.querySelector(selector)!)
    }
    this.display.preview()
  }
  map(canvas:HTMLCanvasElement,e:MouseEvent){
    if(!this.session.run)return
    this.session.run.marker={...pointOnMap(canvas,e),name:'导航标记'}
    this.sound.cue('open')
    this.paint()
  }
  private update(dt:number){
    const r=this.session.run
    if(!r||!this.flow.live)return
    const axes=this.input.sample()
    r.step(axes,dt)
    for(const event of r.combat.drain()){
      this.display.signal(event)
      if(event.type==='phase')this.notice(r.p.stats.breakScan?'蝉蜕屏障展开　·　自动扫描启动':'蝉蜕外壳　·　相位屏障已展开',1800)
      this.sound.effect(event.type,dist(event,r.p),Math.sin(angleTo(r.p,event)-axes.yaw))
    }
    for(const msg of r.notice.splice(0))this.notice(msg)
    if(r.evac.current){
      const tick=Math.floor(r.evac.progress)
      if(tick!==this.lastEvac){this.lastEvac=tick;this.sound.cue('evac')}
    }else this.lastEvac=-1
    if(r.result){this.end();return}
    this.autoSave(r)
  }
  private autoSave(r:NonNullable<Session['run']>){
    if(r.spent-this.lastAuto>=RUN.autoSaveSeconds){
      this.lastAuto=r.spent
      this.session.persist()
    }
  }
  private frame=(now:number)=>{
    if(!this.running)return
    const dt=Math.max(0,(now-this.last)/1000)
    this.last=now
    if(!document.hidden){
      if(this.flow.live)this.loop.advance(dt,step=>this.update(step))
      const r=this.session.run
      if(r&&this.flow.planning){
        r.planFor(dt)
        const clock=document.querySelector<HTMLElement>('[data-countdown]')
        const label=clockText(r.remaining)
        if(clock&&clock.textContent!==label)clock.textContent=label
        if(r.result)this.end()
        else this.autoSave(r)
      }
      this.sound.environment(!this.flow.top,r?.spec.weather,r?.p.velocity)
      this.display.draw(now,this.input,this.loop.alpha)
    }
    requestAnimationFrame(this.frame)
  }
}
