import {Engine,disposeTree} from './engine'
import {TerrainView} from './landscape'
import {Stage} from './stage'
import {Bench} from './bench'
import {previewFit} from '../ui/workshop'
import {RaidView} from './raidView'
import type {Session} from '../core/session'
import type {Input} from '../core/input'
import type {Desk} from '../ui/base'
import {Cartography} from '../ui/cartography'
import {Hud} from '../ui/hud'
import {plan} from '../world/sortie'

export class Display {
  readonly engine:Engine
  view?:RaidView
  private stage?:Stage
  private bench?:Bench
  private terrain?:TerrainView
  get needsTerrain(){
    return !this.terrain||this.terrain.compact!==(this.session.settings.quality===0)
  }
  private releaseTerrain(){
    if(!this.terrain)return
    disposeTree(this.terrain.root)
    this.terrain=undefined
  }
  private hud?:Hud
  private chart?:Cartography
  private drawAt=0
  private dirty=true
  constructor(readonly canvas:HTMLCanvasElement,private app:HTMLElement,private session:Session,private desk:Desk){
    this.engine=new Engine(canvas,session.settings)
    window.addEventListener('resize',()=>this.dirty=true)
  }
  private get map(){return this.chart??=new Cartography(this.session.layout)}
  setQuality(){
    this.engine.setQuality(this.session.settings)
    this.dirty=true
  }
  preview(){
    const el=document.querySelector<HTMLCanvasElement>('#brief-map')
    if(el)this.map.paint(el,plan(this.desk.seed))
  }
  region(){
    const r=this.session.run
    const chart=document.querySelector<HTMLCanvasElement>('#region')
    if(chart&&r)this.map.paint(chart,r.spec,r)
  }
  spin(delta:number){
    if(this.bench)this.bench.rotate(delta)
    else this.stage?.rotate(delta)
  }
  recenter(){this.bench?.reset()}
  pick(x:number,y:number){return this.bench?.pick(x,y)}
  sync(){
    const {flow,profile,run,settings}=this.session
    this.dirty=true
    const editing=flow.top==='workshop'||(flow.screen==='base'&&flow.tab==='tune')
    this.app.classList.toggle('bench-on',!!run&&editing)
    if(this.bench&&(!editing||profile?.selected!==this.bench.hull)){
      this.bench.dispose();this.bench=undefined
      this.engine.renderer.renderLists.dispose()
    }
    if(run&&this.view?.raid===run)this.view.rover.refit(run.fit)
    if(editing&&profile){
      const fit=previewFit(run?.fit??profile.fit[profile.selected],this.desk)
      this.bench??=new Bench(this.engine,profile.selected,fit)
      this.bench.sync(fit,this.desk.slot,this.desk.exploded,!!run)
      return
    }
    if(run){
      if(run===this.view?.raid)return
      this.stage?.dispose();this.stage=undefined
      this.view?.dispose()
      this.engine.renderer.renderLists.dispose()
      const compact=settings.quality===0
      if(this.terrain&&this.terrain.compact!==compact)this.releaseTerrain()
      this.terrain??=new TerrainView(run.layout,compact)
      this.view=new RaidView(this.engine,run,settings,this.terrain)
      this.hud=new Hud(this.app,run,this.map)
      return
    }
    if(this.view){
      this.view.dispose();this.view=undefined;this.hud=undefined
      this.engine.renderer.renderLists.dispose()
    }
    const garage=flow.screen!=='menu'
    if(!garage||settings.quality===0)this.releaseTerrain()
    const h=garage&&flow.tab==='garage'?this.desk.hull:profile?.selected||'atlas'
    const fit=profile?.fit[h]||{}
    if(!this.stage||this.stage.garage!==garage){
      this.stage?.dispose()
      this.stage=new Stage(this.engine,garage,h,fit,settings)
    }else this.stage.select(h,fit)
  }
  signal(event:import('../gameplay/combat').Signal){
    this.view?.signal(event)
    this.hud?.signal(event)
  }
  draw(time:number,input:Input,alpha=0){
    const {flow,run,settings}=this.session
    const dt=Math.min(.15,(time-this.drawAt)/1000)
    if(this.bench){
      if(!this.dirty&&dt<1/50)return
      this.drawAt=time
      this.bench.draw(dt,settings)
      this.dirty=false
      return
    }
    if(!this.dirty){
      if(run&&!flow.live)return
      if(!run&&dt<(flow.top||flow.screen==='base'&&!['garage','service','tune'].includes(flow.tab)?1/16:1/46))return
    }
    this.drawAt=time
    if(run&&this.view){
      const axes=input.axes()
      this.view.draw(flow.live?dt:0,axes,input.zoom,settings,flow.live?alpha:0)
      this.hud?.draw(this.engine.camera,input.yaw,settings,this.dirty,axes.precision)
    }else this.stage?.draw(dt,settings)
    this.dirty=false
  }
}
