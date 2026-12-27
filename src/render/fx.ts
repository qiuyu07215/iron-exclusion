import * as T from 'three'
import { type Combat, type Signal } from '../gameplay/combat'
import { RUN } from '../config/rules'
import type { Weather } from '../config/map'
import { Rng, TAU, clamp, dist2, offset } from '../core/math'
import { groundY } from '../world/terrain'
import { puffTexture } from './textures'
import type { Settings } from '../config/settings'

interface Particle {
  x:number;y:number;z:number;vx:number;vy:number;vz:number
  size:number;life:number;max:number;color:number;kind:'dust'|'chip'|'spark';phase:number
}
const MAX_FX=560,PRINTS=320
const newParticle=():Particle=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,size:1,life:0,max:1,color:0,kind:'dust',phase:0})

export class Effects {
  readonly root=new T.Group()
  private pool=Array.from({length:MAX_FX},newParticle)
  private cursor=0
  private rng=new Rng(309)
  private dummy=new T.Object3D()
  private color=new T.Color()
  private solids=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshLambertMaterial({flatShading:true}),MAX_FX)
  private sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false}),MAX_FX)
  private haze=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:puffTexture(),opacity:.37,transparent:true,depthWrite:false}),MAX_FX)
  private shots=new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial({toneMapped:false}),RUN.pulsePool)
  private halos=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({toneMapped:false,depthWrite:false,blending:T.AdditiveBlending,transparent:true,map:puffTexture()}),RUN.pulsePool)
  private prints=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0x191412,transparent:true,opacity:.271,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}),PRINTS)
  private ring=new T.Mesh(new T.RingGeometry(.97,1,84),new T.MeshBasicMaterial({color:0x5affdd,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}))
  private printIndex=0
  private printCount=0
  private lastTravel=0
  private scanTime=0
  private mistDelay=0
  private level=1
  private rain?:T.LineSegments<T.BufferGeometry,T.LineBasicMaterial>
  private rainPoints?:Float32Array
  constructor(private combat:Combat,private weather:Weather,settings:Settings){
    this.level=settings.particles/100
    for(const m of [this.solids,this.sparks,this.haze,this.shots,this.halos,this.prints]){
      m.frustumCulled=false;m.count=0;m.instanceMatrix.setUsage(T.DynamicDrawUsage);this.root.add(m)
    }
    this.ring.visible=false;this.ring.rotation.x=-Math.PI/2;this.root.add(this.ring)
    if(weather==='rain'){
      const positions=this.rainPoints=new Float32Array(1250*6)
      const geom=new T.BufferGeometry()
      for(let i=0;i<positions.length;i+=6){
        positions[i]=this.rng.range(-38,38);positions[i+1]=this.rng.range(-5,38);positions[i+2]=this.rng.range(-38,38)
      }
      geom.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage))
      this.rain=new T.LineSegments(geom,new T.LineBasicMaterial({color:0xa1c6d9,transparent:true,opacity:.42,depthWrite:false}))
      this.rain.frustumCulled=false
      this.root.add(this.rain)
    }
  }
  private puff(x:number,y:number,z:number,color:number,kind:Particle['kind'],scale:number) {
    if(this.rng.next()>this.level)return
    const p=this.pool[this.cursor++%MAX_FX]
    const a=this.rng.next()*TAU
    const dust=kind==='dust',speed=this.rng.range(dust?.25:1.75,dust?2.1:9.5)*scale
    p.x=x;p.y=y;p.z=z;p.phase=a
    p.size=this.rng.range(dust?.85:.044,dust?2.72:kind==='chip'?.302:.115)*scale
    p.vx=Math.cos(a)*speed;p.vz=Math.sin(a)*speed
    p.vy=this.rng.range(dust?.34:.83,dust?1.24:9.14)*scale
    p.color=color;p.kind=kind
    p.max=p.life=this.rng.range(.42,dust?1.5:1.04)
  }
  signal(evt:Signal){
    const {type,x,y,z}=evt
    if(type==='touchdown')for(let i=0;i<29;i++)this.puff(x,y+.33,z,0xc4a777,'dust',1.92)
    if(type==='pierce')for(let i=0;i<20;i++)this.puff(x,y,z,0x9efffc,'spark',1.75)
    if(type==='timber'){
      for(let i=0;i<17;i++)this.puff(x,y,z,i%2?0xd5a469:0x826044,'chip',1.18)
      for(let i=0;i<7;i++)this.puff(x,y+.62,z,0xada67d,'dust',1.2)
    }
    if(type==='wake'){
      for(let i=0;i<7;i++)this.puff(x,y,z,0x645c50,'dust',.8)
      for(let i=0;i<9;i++)this.puff(x,y,z,0xffb66a,'spark',.62)
    }
    if(type==='phase')for(let i=0;i<38;i++)this.puff(x,y,z,i%2?0x8bf8ff:0xb1abff,'spark',1.61)
    if(type==='scan'){
      this.ring.position.set(x,y+.36,z);this.scanTime=1.68
    }
    if(type==='collapse'){
      for(let i=0;i<31;i++)this.puff(x,y,z,this.rng.pick([0x654933,0xa06742,0x354245]),'chip',1.2)
      for(let i=0;i<24;i++)this.puff(x,y,z,i%2?0xff8b25:0xffe086,'spark',1.34)
      for(let i=0;i<9;i++)this.puff(x,y,z,0x615341,'dust',1.37)
    }
    if(type==='link'&&evt.bot){
      for(let i=0;i<12;i++)this.puff(x+(evt.bot.x-x)*i/12,y,z+(evt.bot.z-z)*i/12,0x62ffb6,'spark',.61)
    }
    if(['barrier','hurt','spark','healed','bump'].includes(type)){
      const col=type==='barrier'?0x74cfff:type==='healed'?0x52ff9b:0xffb546
      for(let i=0;i<(type==='bump'?4:15);i++)this.puff(x,y,z,col,'spark',1)
    }
  }
  private tread(){
    const p=this.combat.p
    if(Math.abs(p.travel-this.lastTravel)<.56)return
    this.lastTravel=p.travel
    const water=p.ground==='water'
    for(const side of [-1,1]){
      const at=offset(p,p.yaw,-Math.sign(p.velocity)*2,side*(p.stats.radius-.45))
      if(!water){
        const obj=this.dummy
        obj.position.set(at.x,groundY(at.x,at.z)+.069,at.z)
        obj.rotation.set(p.pitch-Math.PI/2,-p.yaw,0,'YXZ')
        obj.scale.set(.787,.49,1);obj.updateMatrix()
        this.prints.setMatrixAt(this.printIndex++%PRINTS,obj.matrix)
        this.printCount=Math.min(PRINTS,this.printCount+1)
        this.prints.count=this.printCount
        this.prints.instanceMatrix.needsUpdate=true
      }
      if(this.rng.chance(water?.97:p.ground==='road'?.29:.81)){
        this.puff(at.x,p.y+.21,at.z,water?0xabc7cf:0xad956e,'dust',clamp(Math.abs(p.velocity)*.053,.41,1.2))
      }
    }
  }
  private weatherStep(dt:number,camera:T.Camera){
    const p=this.combat.p
    this.mistDelay-=dt
    if(this.weather==='dust'&&this.mistDelay<=0){
      this.mistDelay=.065
      const x=p.x+this.rng.range(-40,40),z=p.z+this.rng.range(-40,40)
      this.puff(x,groundY(x,z)+.56,z,0xcd955b,'dust',4.2)
    }
    if(this.rain&&this.rainPoints){
      this.rain.position.copy(camera.position)
      const pos=this.rainPoints
      for(let k=0;k<pos.length;k+=6){
        pos[k+1]-=dt*26;pos[k]+=dt*5
        if(pos[k+1]<-9){pos[k+1]=34;pos[k]=this.rng.range(-38,38)}
        pos[k+3]=pos[k]-.27;pos[k+4]=pos[k+1]+1.26;pos[k+5]=pos[k+2]
      }
      this.rain.geometry.attributes.position.needsUpdate=true
      this.rain.geometry.setDrawRange(0,Math.floor(this.level*1250)*2)
    }
  }
  update(camera:T.Camera,dt:number,settings:Settings) {
    this.level=settings.particles/100
    this.tread()
    this.weatherStep(dt,camera)
    const p=this.combat.p
    this.scanTime=Math.max(0,this.scanTime-dt)
    this.ring.visible=this.scanTime>0
    if(this.scanTime){
      this.ring.scale.setScalar((1-this.scanTime/1.68)*p.stats.scan+1)
      this.ring.material.opacity=this.scanTime*.35
    }
    const obj=this.dummy
    const pack=[this.solids,this.haze,this.sparks,this.shots,this.halos]
    for(const m of pack)m.count=0
    for(const f of this.pool){
      if(f.life<=0)continue
      f.life-=dt
      if(f.life<=0)continue
      f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt
      const dust=f.kind==='dust'
      if(!dust)f.vy-=dt*15.31
      const m=dust?this.haze:f.kind==='chip'?this.solids:this.sparks
      obj.position.set(f.x,f.y,f.z)
      const ratio=f.life/f.max
      if(dust){
        obj.quaternion.copy(camera.quaternion)
        obj.scale.setScalar(f.size*(.45+Math.sin(ratio*Math.PI))*Math.min(1,ratio*4))
      }else {
        obj.rotation.set(f.phase+ratio*4,ratio*5,ratio*6)
        obj.scale.setScalar(f.size*Math.min(1,ratio*3))
        if(f.kind==='spark')obj.scale.z*=2.34
      }
      obj.updateMatrix()
      m.setColorAt(m.count,this.color.setHex(f.color));m.setMatrixAt(m.count++,obj.matrix)
    }
    for(const shot of this.combat.pool){
      if(!shot.active||dist2(shot,p)>220*220)continue
      const player=shot.owner<0
      obj.position.set(shot.x,shot.y,shot.z)
      obj.rotation.set(-Math.atan2(shot.vy,Math.hypot(shot.vx,shot.vz)),Math.atan2(shot.vx,shot.vz),0,'YXZ')
      obj.scale.set(player?.14:.238,player?.14:.238,player?1.64:.704);obj.updateMatrix()
      this.shots.setColorAt(this.shots.count,this.color.setHex(player?shot.piercing?0xfff5c2:0xb4ffff:0xffb457))
      this.shots.setMatrixAt(this.shots.count++,obj.matrix)
      obj.quaternion.copy(camera.quaternion);obj.scale.setScalar(2.58);obj.updateMatrix()
      this.halos.setColorAt(this.halos.count,this.color.setHex(player?0x21deff:0xff5e26))
      this.halos.setMatrixAt(this.halos.count++,obj.matrix)
    }
    for(const m of pack){
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor)m.instanceColor.needsUpdate=true
    }
  }
}
