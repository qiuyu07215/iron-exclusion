import * as T from 'three'
import type { Raid } from '../gameplay/raid'
import type { Signal } from '../gameplay/combat'
import type { Settings } from '../config/settings'
import type { Axes } from '../core/input'
import {STEP} from '../core/loop'
import { Engine,disposeTree,prepareShadows } from './engine'
import { Landscape, type TerrainView } from './landscape'
import { Rover } from './rover'
import { Machines } from './machines'
import {Airship} from './airlift'
import { Sites } from './sites'
import { Effects } from './fx'
import { Follow } from './follow'
import {angleTo,clamp,dist,ease,wrapAngle} from '../core/math'

export class RaidView {
  readonly scene=new T.Scene()
  readonly land:Landscape
  readonly rover:Rover
  readonly bots:Machines
  private ship=new Airship()
  readonly sites:Sites
  readonly fx:Effects
  readonly follow:Follow
  private light:T.DirectionalLight
  private assistYaw=0
  constructor(readonly engine:Engine,readonly raid:Raid,settings:Settings,terrain:TerrainView){
    const {scene}=this
    terrain.resetTrees(raid.combat.nav.index.felled)
    this.land=new Landscape(scene,raid.layout,raid.spec.weather,settings,terrain)
    this.follow=new Follow(raid.combat.nav.index)
    this.rover=new Rover(raid.p.hull,raid.fit)
    this.bots=new Machines(raid.combat.bots)
    this.sites=new Sites(raid)
    this.fx=new Effects(raid.combat,raid.spec.weather,settings)
    scene.add(this.rover.root,this.bots.root,this.sites.root,this.fx.root,this.ship.root)
    prepareShadows(scene)
    this.light=new T.DirectionalLight(0xb6deff,raid.spec.weather==='night'?1.37:.57)
    scene.add(this.light,this.light.target)
    const warm=new T.HemisphereLight(0x97cbff,0xbaa785,.65)
    scene.add(warm)
    // A stable light count keeps a single set of shaders for the cached world.
    const night=raid.spec.weather==='night'||raid.spec.weather==='rain'
    const spot=new T.SpotLight(0xffe9bb,night?410:18,52,.678,.54,1.46)
    spot.position.set(0,1.68,-2.8)
    spot.target.position.set(0,.32,-14)
    this.rover.root.add(spot,spot.target)
  }
  signal(evt:Signal){
    this.fx.signal(evt)
    if(evt.type==='timber'&&evt.treeId!==undefined)this.land.terrain.fell(evt.treeId,this.raid.elapsed,evt.value)
    if(evt.type==='hurt')this.follow.jolt(.75)
    if(evt.type==='emit')this.follow.jolt(.32)
    if(evt.type==='bump')this.follow.jolt(.43)
    if(evt.type==='collapse'&&dist(evt,this.raid.p)<18)this.follow.jolt(.51)
  }
  draw(dt:number,axes:Axes,zoom:number,settings:Settings,alpha=0) {
    const {raid,engine}=this
    const p=raid.p,t=raid.elapsed,camera=engine.camera
    this.follow.update(camera,p,axes,zoom,settings.fov,dt)
    this.land.update(camera,t,settings)
    this.light.position.copy(camera.position);this.light.position.y+=9
    this.light.target.position.set(p.x,p.y,p.z)
    const target=raid.combat.bots[p.target]
    const tilt=Math.atan(raid.combat.gunSlope(axes.pitch,target))
    const offset=target?wrapAngle(angleTo(p,target)-p.upper):0
    this.assistYaw+=(offset-this.assistYaw)*(p.kick>.15?1:ease(25,dt))
    // Smooth sub-tick rotation on high refresh displays without changing collision state.
    const extra=p.spin*alpha*STEP
    const yaw=p.yaw+extra,upper=p.upper+this.assistYaw
    const relative=yaw-upper
    const base=p.pitch*Math.cos(relative)-p.roll*Math.sin(relative)
    this.rover.update({...p,yaw,upper,steerTravel:p.steerTravel+extra},t,p.kick/.19,Math.max(p.hurt/.55,p.barrier>0?.37:0),clamp(tilt-base,-.59,.48))
    this.bots.update(p,t)
    this.sites.update(t)
    this.ship.update(raid.airlift,t)
    this.fx.update(camera,Math.min(dt,.1),settings)
    engine.draw(this.scene)
  }
  dispose(){
    this.land.terrain.root.removeFromParent()
    disposeTree(this.scene)
  }
}
