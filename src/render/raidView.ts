import * as T from 'three'
import type { Raid } from '../gameplay/raid'
import type { Signal } from '../gameplay/combat'
import type { Settings } from '../config/settings'
import type { Axes } from '../core/input'
import { Engine,disposeTree,prepareShadows } from './engine'
import { Landscape, type TerrainView } from './landscape'
import { Rover } from './rover'
import { Machines } from './machines'
import {Airship} from './airlift'
import { Sites } from './sites'
import { Effects } from './fx'
import { Follow } from './follow'
import {BOTS} from '../config/bots'
import {RUN} from '../config/rules'
import {groundY} from '../world/terrain'
import {clamp,dist} from '../core/math'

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
  constructor(readonly engine:Engine,readonly raid:Raid,settings:Settings,terrain:TerrainView){
    const {scene}=this
    this.land=new Landscape(scene,raid.layout,raid.spec.weather,settings,terrain)
    this.follow=new Follow(raid.layout.index)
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
    if(evt.type==='hurt')this.follow.jolt(.75)
    if(evt.type==='emit')this.follow.jolt(.32)
    if(evt.type==='bump')this.follow.jolt(.43)
    if(evt.type==='collapse'&&dist(evt,this.raid.p)<18)this.follow.jolt(.51)
  }
  draw(dt:number,axes:Axes,zoom:number,settings:Settings) {
    const {raid,engine}=this
    const p=raid.p,t=raid.elapsed,camera=engine.camera
    this.follow.update(camera,p,axes,zoom,settings.fov,dt)
    this.land.update(camera,t,settings)
    this.light.position.copy(camera.position);this.light.position.y+=9
    this.light.target.position.set(p.x,p.y,p.z)
    const target=raid.combat.bots[p.target]
    const tilt=target?Math.atan2(groundY(target.x,target.z)+BOTS[target.kind].lift-p.y-2.5,dist(p,target)):RUN.neutralPitch-axes.pitch
    this.rover.update(p,t,p.kick/.19,Math.max(p.hurt/.55,p.barrier>0?.37:0),clamp(tilt-p.pitch,-.28,.38))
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
