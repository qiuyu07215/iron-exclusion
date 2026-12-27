import { clamp, wrapAngle } from './math'
import {RUN} from '../config/rules'

export const keys = ['KeyW','KeyA','KeyS','KeyD','KeyE','KeyR','KeyQ','KeyG','KeyF','KeyM','KeyC','Tab','Escape','Space','F1','KeyX']
export interface Axes { throttle:number; steering:number; brake:boolean; fire:boolean; pressed?:boolean; yaw:number; pitch:number; precision:boolean }
export const idleAxes=():Axes=>({throttle:0,steering:0,brake:false,fire:false,yaw:0,pitch:RUN.neutralPitch,precision:false})
export class Input {
  private down=new Set<string>()
  aimMode:'hold'|'toggle'='hold'
  private tap=0
  private pressed=false
  private firing=false
  private requested=false
  private precision=false
  yaw=0
  pitch:number=RUN.neutralPitch
  zoom=13
  sensitivity=50
  constructor(private canvas:HTMLCanvasElement,private live:()=>boolean,
    onAction:(code:string)=>void, onBlur:()=>void) {
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing) return
      if(!keys.includes(e.code)) return
      if(!this.live() && (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) && e.code!=='Escape')return
      const bagKey=e.code==='Tab'&&!!document.querySelector('#modal [data-list="bag"]')
      if(this.live()||bagKey||e.code==='Escape'||e.code==='F1')e.preventDefault()
      if(e.repeat) return
      if(this.live()){
        this.down.add(e.code)
        if(e.code==='KeyA'||e.code==='KeyD')this.tap=Number(this.down.has('KeyD'))-Number(this.down.has('KeyA'))
      }
      onAction(e.code)
    })
    window.addEventListener('keyup',e=>this.down.delete(e.code))
    canvas.addEventListener('mousedown',e=>{
      if(!this.live())return
      if(e.button===0) this.pressed=this.firing=true
      if(e.button===2) this.precision=this.aimMode==='hold'||!this.precision
      if(!this.locked) this.capture()
    })
    window.addEventListener('mouseup',e=>{
      if(e.button===0)this.firing=false
      if(e.button===2&&this.aimMode==='hold')this.precision=false
    })
    window.addEventListener('mousemove',e=>{
      if(!this.live() || (!this.locked && e.target!==canvas))return
      const s=(0.00035+this.sensitivity*0.00004)*(this.precision?.55:1)
      this.yaw=wrapAngle(this.yaw+clamp(e.movementX,-480,480)*s)
      this.pitch=clamp(this.pitch+clamp(e.movementY,-360,360)*s*.68,-.26,.94)
    })
    canvas.addEventListener('wheel',e=>{
      if(!this.live())return
      e.preventDefault()
      this.zoom=clamp(this.zoom+Math.sign(e.deltaY)*1.25,6.5,23)
    },{passive:false})
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    document.addEventListener('pointerlockchange',()=>{
      const was=this.requested
      this.requested=this.locked
      if(this.locked&&!this.live())this.release()
      else if(was&&!this.locked&&this.live())onBlur()
    })
    document.addEventListener('pointerlockerror',()=>{this.requested=false})
    window.addEventListener('blur',()=>{this.reset();onBlur()})
    document.addEventListener('visibilitychange',()=>{if(document.hidden){this.reset();onBlur()}})
  }
  get locked(){return document.pointerLockElement===this.canvas}
  capture(){
    if(!this.live()||this.locked||!this.canvas.requestPointerLock)return
    try {this.canvas.requestPointerLock()?.catch(()=>{this.requested=false})}catch{this.requested=false}
  }
  release(){
    this.reset()
    this.requested=false
    if(this.locked) document.exitPointerLock()
  }
  reset(){this.down.clear();this.tap=0;this.pressed=this.precision=this.firing=false}
  center(heading=0){this.yaw=heading;this.pitch=RUN.neutralPitch}
  sample():Axes{
    const axes=this.axes()
    axes.steering ||= this.tap
    this.tap=0
    axes.pressed=this.pressed
    axes.fire ||= this.pressed
    this.pressed=false
    return axes
  }
  axes():Axes{
    const key=(code:string)=>Number(this.down.has(code))
    return {throttle:key('KeyW')-key('KeyS'),steering:key('KeyD')-key('KeyA'),brake:this.down.has('Space'),
      fire:this.firing,yaw:this.yaw,pitch:this.pitch,precision:this.precision}
  }
}
