import * as T from 'three'
import type {Settings} from '../config/settings'
import type {Fitting,Hull} from '../config/vehicles'
import {ease,mix} from '../core/math'
import { Engine,disposeTree,prepareShadows } from './engine'
import { Sky } from './sky'
import { Film } from './film'
import { Rover } from './rover'
import { exclusionBackdrop, hangarBackdrop,moteField } from './backdrop'

export class Stage {
  readonly scene=new T.Scene()
  readonly sky:Sky
  private rover:Rover
  private smoke:(time:number,rate:number)=>void
  private motes:(time:number,rate:number)=>void
  private look=new T.Vector3()
  private spin=0
  private desired=0
  private clock=0
  private movie?:Film
  private id=''
  constructor(readonly engine:Engine,readonly garage:boolean,hull:Hull,fit:Fitting,settings:Settings) {
    this.sky=new Sky(this.scene,garage?'hangar':'hero',settings.quality,garage?-1:.294,garage?-.95:-2.455)
    this.smoke=garage?hangarBackdrop(this.scene):exclusionBackdrop(this.scene)
    this.motes=moteField(this.scene,garage?0x9dceda:0xffdc99)
    this.rover=new Rover(hull,fit)
    this.id=hull+JSON.stringify(fit)
    prepareShadows(this.scene)
    prepareShadows(this.rover.root)
    this.scene.add(this.rover.root)
    const fill=new T.DirectionalLight(garage?0xbedbff:0xffe1be,garage?1.89:2.24)
    fill.position.set(-5.3,7.8,6.8)
    const bounce=new T.DirectionalLight(0xa4d8f9,garage?1.12:1.08)
    bounce.position.set(5,2,4)
    this.scene.add(fill,bounce)
    if(!garage){
      const rimLight=new T.DirectionalLight(0xffad61,3.25)
      rimLight.position.set(3.8,3.5,-5.43)
      this.scene.add(rimLight)
      const warm=new T.PointLight(0xffc188,44,9,2)
      warm.position.set(6.7,3,3.765);this.scene.add(warm)
    }
    if(garage){
      this.sky.sun.castShadow=false
      fill.castShadow=true
      const sc=fill.shadow.camera
      sc.left=-7;sc.right=7;sc.top=7;sc.bottom=-7;sc.far=26;sc.updateProjectionMatrix()
      fill.shadow.mapSize.setScalar(settings.quality===0?1024:2048)
      fill.shadow.bias=-.00026;fill.shadow.normalBias=.01
    }else{
      const fog=this.scene.fog as T.FogExp2
      fog.density=.0168
      fog.color.setHex(0xd69560)
    }
  }
  rotate(amount:number){if(this.garage)this.desired+=amount}
  select(h:Hull,fit:Fitting){
    const key=h+JSON.stringify(fit)
    if(key===this.id)return
    this.id=key
    if(this.rover.hull===h){this.rover.refit(fit);return}
    this.scene.remove(this.rover.root);disposeTree(this.rover.root)
    this.rover=new Rover(h,fit)
    prepareShadows(this.rover.root)
    this.scene.add(this.rover.root)
  }
  draw(dt:number,settings:Settings){
    const g=this.garage,cam=this.engine.camera
    this.clock+=dt
    const t=this.clock
    const aspect=cam.aspect
    const width=Math.max(13.9,(g?11:8.36)*aspect)
    const dist=width/(2*Math.tan((g?34:32)*Math.PI/360)*aspect)
    const compact=aspect<1.24
    cam.fov=g?34:32;cam.updateProjectionMatrix()
    cam.position.set(0,g?5.13:2.6,dist+Math.sin(t*.177)*.093)
    this.look.set(0,g?1.837:compact?2.85:2.23,0)
    cam.lookAt(this.look)
    this.spin=mix(this.spin,this.desired,ease(12,dt))
    const offsetX=g?0:width*(compact?.132:.173)
    this.rover.root.position.set(offsetX,g?.261:.035,0)
    this.rover.root.rotation.y=2.275+this.spin+Math.sin(t*.12)*.043
    this.rover.present(t,g?-.142:-.132+Math.sin(t*.269)*.044)
    this.sky.place(offsetX,1,0)
    this.sky.update(cam,t)
    this.motes(t,settings.particles)
    this.smoke(t,settings.particles/100)
    if(settings.quality>0&&this.engine.renderer.extensions.has('EXT_color_buffer_float')){
      this.movie??=new Film(g)
      this.movie.draw(this.engine.renderer,this.scene,cam)
    }else this.engine.draw(this.scene)
  }
  dispose(){this.movie?.dispose();disposeTree(this.scene)}
}
