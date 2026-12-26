import * as T from 'three'
import {SLOTS,type Fitting,type Hull,type Slot} from '../config/vehicles'
import {clamp,ease,mix,wrapAngle} from '../core/math'
import {Rover} from './rover'
import {Engine,disposeTree,prepareShadows} from './engine'
import {surfaceCanvas,texture} from './textures'
import {Batch} from './geometry'
import type {Settings} from '../config/settings'

function blueprint(){
  const {canvas,g}=surfaceCanvas(1024)
  g.fillStyle='#111f28';g.fillRect(0,0,1024,1024)
  g.translate(512,512)
  for(let i=-20;i<=20;i++){
    g.lineWidth=i%4?1:2;g.strokeStyle=i%4?'#1d323d':'#26434f'
    g.beginPath();g.moveTo(-512,i*26);g.lineTo(512,i*26);g.moveTo(i*26,-512);g.lineTo(i*26,512);g.stroke()
  }
  for(const r of [165,173,243,257,300]){
    g.strokeStyle='#457280';g.lineWidth=r===243?3:1
    g.setLineDash(r===300?[6,7]:[])
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()
  }
  g.setLineDash([])
  for(let i=0;i<120;i++){
    g.rotate(Math.PI/60)
    g.fillStyle=i%5?'#527887':'#b78845';g.fillRect(-1.6,247,3.2,i%5?5:19)
  }
  const ground=new T.Mesh(new T.PlaneGeometry(33,33),new T.MeshStandardMaterial({map:texture(canvas),metalness:.35,roughness:.71}))
  ground.receiveShadow=true
  ground.rotation.x=-Math.PI/2
  return ground
}

const angles:Record<Slot,number>={drive:2.08,shell:2.384,pulse:2.337,cell:.638,scan:2.163,cargo:.812}
export class Bench {
  private scene=new T.Scene()
  private camera=new T.PerspectiveCamera(30,1,.3,100)
  private rover:Rover
  private yaw=2.175
  private desired=this.yaw
  private clock=0
  private amount=0
  private slot:Slot='drive'
  private split=true
  private area?:HTMLElement
  private start=true
  private ray=new T.Raycaster()
  private pulse=new T.Group()
  private marker?:HTMLElement
  private focus=new T.Vector3()
  private anchors=new Map<Slot,T.Vector3>()
  private lines:T.LineSegments
  private buffer=new Float32Array(6*6)
  private shadow:T.DirectionalLight
  private lastWidth=1
  private lastHeight=1
  private field=false
  constructor(private engine:Engine,readonly hull:Hull,fit:Fitting){
    const scene=this.scene
    scene.background=new T.Color(0x0c1821)
    scene.fog=new T.FogExp2(0x0c1821,.021)
    this.rover=new Rover(hull,fit)
    scene.add(this.rover.root,blueprint(),new T.HemisphereLight(0xc8eeff,0xb0b7ae,1.8))
    const key=this.shadow=new T.DirectionalLight(0xffefdc,2.58)
    key.position.set(-5,10,8)
    key.castShadow=true
    const sc=key.shadow.camera
    Object.assign(sc,{left:-7,right:7,top:8,bottom:-8,far:39})
    sc.updateProjectionMatrix()
    key.shadow.mapSize.set(1024,1024)
    key.shadow.normalBias=.022;key.shadow.bias=-.00023
    const edge=new T.DirectionalLight(0x9eeafe,3.24)
    edge.position.set(4,5,-6)
    const rim=new T.DirectionalLight(0xffc786,1.07)
    rim.position.set(7,3,2)
    const glow=new Batch()
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24
      glow.box(i%6?0x48838e:0xffad47,5.67*Math.sin(a),.021,5.67*Math.cos(a),.31,.036,.061,0,a)
    }
    this.pulse.add(glow.mesh(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false))
    const segments=new T.BufferGeometry()
    segments.setAttribute('position',new T.BufferAttribute(this.buffer,3).setUsage(T.DynamicDrawUsage))
    this.lines=new T.LineSegments(segments,new T.LineBasicMaterial({color:0x93ebf7,transparent:true,opacity:.6,depthWrite:false}))
    this.lines.frustumCulled=false
    scene.add(key,edge,rim,this.pulse,this.lines)
    prepareShadows(scene)
    this.setAnchors()
  }
  private setAnchors(){
    const {h,d,w,th,td}=this.rover.rig
    this.anchors.set('drive',new T.Vector3(-w*.47,.68,-.55))
    this.anchors.set('shell',new T.Vector3(-w*.46,h*.85,-d*.25))
    this.anchors.set('cell',new T.Vector3(.28,h*1.113,d*.459))
    this.anchors.set('cargo',new T.Vector3(-w*.37,h*1.244,d*.29))
    this.anchors.set('scan',new T.Vector3(0,th*1.53,.65))
    this.anchors.set('pulse',new T.Vector3(0,th*.74,-td*.665))
  }
  sync(fit:Fitting,slot:Slot,split:boolean,field:boolean){
    if(slot!==this.slot||this.start)this.desired=this.yaw+wrapAngle(angles[slot]-this.yaw)
    this.rover.refit(fit)
    this.slot=slot;this.split=split;this.field=field
    this.area=document.querySelector<HTMLElement>('.component-view')??undefined
    this.marker=document.querySelector<HTMLElement>('#selected-anchor')??undefined
  }
  rotate(dx:number){this.desired+=dx}
  reset(){this.desired=this.yaw+wrapAngle(angles[this.slot]-this.yaw)}
  pick(x:number,y:number){
    const {width:w,height:h}=this.engine
    this.ray.setFromCamera(new T.Vector2(x/w*2-1,1-y/h*2),this.camera)
    const candidates=[...this.rover.mounts.values()].map(m=>m.root)
    const hit=this.ray.intersectObjects(candidates,true).find(p=>p.object instanceof T.Mesh)
    if(!hit)return
    let node:T.Object3D|null=hit.object
    while(node&&!node.userData.slot)node=node.parent
    return node?.userData.slot as Slot|undefined
  }
  private mark(){
    const pt=this.focus,a=this.amount
    this.lines.visible=a>.035
    for(let i=0;i<SLOTS.length;i++){
      const slot=SLOTS[i],m=this.rover.mounts.get(slot)!
      const pivot=m.root.children[0]
      pt.copy(this.anchors.get(slot)!)
      m.root.localToWorld(pt);pt.toArray(this.buffer,i*6)
      pt.copy(this.anchors.get(slot)!)
      pivot.localToWorld(pt);pt.toArray(this.buffer,i*6+3)
      if(slot===this.slot&&this.marker){
        pt.project(this.camera)
        this.marker.style.left=(pt.x*.5+.5)*100+'%'
        this.marker.style.top=(.5-pt.y*.5)*100+'%'
      }
    }
    this.lines.geometry.attributes.position.needsUpdate=true
  }
  draw(dt:number,s:Settings){
    const {width:w,height:h,renderer}=this.engine
    const area=this.area?.getBoundingClientRect()
    const width=area?.width||w*.51
    const maxSize=this.split?14.3:11.38
    this.clock+=dt
    const k=this.start?1:ease(9,dt)
    this.pulse.rotation.y=this.clock*.056
    this.amount=mix(this.amount,this.split?1:0,k)
    this.yaw=mix(this.yaw,this.desired,k)
    this.lastWidth=mix(this.lastWidth,Math.max(maxSize*w/Math.max(width,w*.35),this.split?h<630?23:17.99:14.5),k)
    this.lastHeight=mix(this.lastHeight,this.split?3.09:1.89,k)
    const cam=this.camera
    cam.aspect=w/h
    const dist=this.lastWidth/(2*Math.tan(cam.fov*Math.PI/360)*cam.aspect)
    cam.position.set(0,this.lastHeight+dist*.394,dist*.919)
    cam.lookAt(0,this.lastHeight,0)
    if(area){
      const x=area.x+area.width/2,y=clamp(area.y+area.height*.51,h*.43,h*.58)
      cam.setViewOffset(w,h,w*.5-x,h*.5-y,w,h)
    }else cam.updateProjectionMatrix()
    this.shadow.castShadow=s.shadows
    this.rover.root.rotation.y=this.yaw
    this.rover.inspect(this.amount,this.split?this.slot:undefined)
    this.rover.present(this.clock,-.061)
    this.start=false
    renderer.render(this.scene,cam)
    this.mark()
    if(this.field&&this.marker)this.marker.classList.add('in-field')
  }
  dispose(){disposeTree(this.scene)}
}
