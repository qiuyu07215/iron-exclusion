import {Flow,type Tab} from './flow'
import {clamp} from './math'
import {Raid,type Snapshot} from '../gameplay/raid'
import {begin} from '../economy/base'
import {fresh,type Profile,type Report} from '../progression/profile'
import {resolveRaid} from '../progression/resolve'
import {Navigation} from '../ai/navigation'
import {SaveStore,type RecordData} from '../save/store'
import {Layout} from '../world/layout'
import {INTRO_SEED} from '../world/sortie'
import type {Settings} from '../config/settings'
import type {Cache} from '../inventory/loot'
import type {Outcome} from '../extraction/evac'

export function randomSeed(){
  const seed=new Uint32Array(1)
  globalThis.crypto.getRandomValues(seed)
  return seed[0]
}
export class Session {
  readonly flow=new Flow()
  settings:Settings
  profile?:Profile
  saved?:Snapshot
  run?:Raid
  last?:Report
  box?:Cache
  seed=INTRO_SEED
  private terrain?:Layout
  private navigation?:Navigation
  constructor(readonly store:SaveStore) {
    this.settings=store.prefs()
    const data=store.read()
    if(data)this.load(data)
  }
  private load(data:RecordData){
    this.profile=data.profile
    this.saved=data.snapshot
    this.last=this.profile.last
    this.seed=this.profile.totals.runs?randomSeed():INTRO_SEED
  }
  restoreBackup(data:RecordData){
    if(this.flow.screen!=='menu'||this.run||!this.store.write(data,true))return false
    this.load(data)
    this.box=undefined
    this.flow.goto('menu')
    return true
  }
  get layout(){return this.terrain??=new Layout()}
  get nav(){return this.navigation??=new Navigation(this.layout.index)}
  makeCareer(){
    this.saved=undefined;this.box=undefined;this.last=undefined
    this.profile=fresh();this.seed=INTRO_SEED;this.run=undefined
    this.flow.goto('base')
    this.store.write({profile:this.profile},true)
  }
  openBase(tab:Tab='garage'){
    if(!this.profile){this.makeCareer();return}
    if(!this.profile.active)this.flow.goto('base',tab)
  }
  persist(){
    if(!this.profile)return false
    const snapshot=this.run?.snapshot()??this.saved
    return this.store.write({profile:this.profile,snapshot})
  }
  launch(){
    if(!this.profile||this.profile.active||this.run)return
    const spec=begin(this.profile,this.seed)
    if(!spec)return
    this.run=new Raid(spec,this.layout,this.nav)
    this.flow.goto('raid');this.persist()
    return this.run
  }
  suspend(){
    if(!this.run)return false
    this.saved=this.run.snapshot()
    this.run=undefined;this.box=undefined
    this.flow.goto('menu')
    this.persist()
    return true
  }
  resume(){
    if(!this.saved||!this.profile?.active||this.run)return
    this.run=Raid.restore(this.saved,this.layout,this.nav)
    this.saved=undefined;this.flow.goto('raid')
    return this.run
  }
  finish(cause?:Outcome){
    if(!this.run||!this.profile)return
    const result=cause?this.run.finish(cause):this.run.result
    if(!result)return
    this.last=resolveRaid(this.profile,result)
    if(!this.last)throw new Error('Settlement without matching active launch')
    this.run=undefined;this.saved=undefined;this.box=undefined;this.seed=randomSeed()
    this.flow.goto('results');this.persist()
    return this.last
  }
  setSeed(value:number){
    this.seed=clamp(Math.round(value),0,0xffffffff)
  }
}
