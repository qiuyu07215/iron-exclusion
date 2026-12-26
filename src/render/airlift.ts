import * as T from 'three'
import {clamp,offset,smooth,TAU} from '../core/math'
import {FLIGHT,type Airlift} from '../world/airlift'
import {Batch} from './geometry'
import {weatheredTexture} from './textures'
import {sign} from './industrial'

const deep=0x253a42,brass=0xde9332,red=0xb74c2d,bone=0xe5dabb,graphite=0x34454b
// The envelope, gondola, props, canopy and payload have independent transforms.
export class Airship {
  readonly root=new T.Group()
  private ship=new T.Group()
  private fans:T.Mesh[]=[]
  private parcel=new T.Group()
  private silk=new T.Group()
  constructor(){
    const mat=new T.MeshStandardMaterial({vertexColors:true,map:weatheredTexture(.77),roughness:.78})
    const b=new Batch()
    b.sphere(bone,0,0,0,13.2,13.7,40)
    b.sphere(brass,0,-1.64,0,12.6,10.61,36.83)
    for(let i=-4;i<=4;i++){
      const r=Math.sqrt(1-(i*4.22/20)**2)
      b.cyl(i===3||i===-3?red:graphite,0,0,i*4.22,r*13.82,Math.abs(i)===3?1.52:.225,24,1,Math.PI/2)
    }
    b.box(deep,0,-6.46,0,4.63,3.67,18.52)
    b.plate(red,0,-7.15,-5,5.2,3.2,8,.16,.78)
    b.plate(0x224350,0,-6.76,-6.73,5.34,1.42,5.22)
    b.box(graphite,0,0,17.8,.68,15.45,6.57,.31)
    b.box(red,0,7.32,20.12,.91,1.81,6.42,.31)
    const blade=new Batch()
    for(let i=0;i<3;i++){
      const a=i*TAU/3
      blade.box(deep,Math.cos(a)*1.09,Math.sin(a)*1.09,0,2.37,.393,.21,.03,0,a)
    }
    const geo=blade.geometry()
    for(const s of [-1,1]){
      b.box(red,s*5.7,0,18.5,6,.85,5.1,0,-s*.24)
      b.box(brass,s*6.7,-4.62,2,7.6,1.48,4.74,0,-s*.21)
      b.cyl(deep,s*9.1,-4.68,3,4.3,5.55,14,.74,Math.PI/2)
      b.cyl(red,s*9.1,-4.68,.373,4.59,.9,14,1,Math.PI/2)
      const prop=new T.Mesh(geo,mat)
      prop.position.set(s*9.1,-4.68,6.13)
      this.fans.push(prop);this.ship.add(prop)
      sign(this.ship,s*6.84,.34,0,7.4,3.12,'17','CARGO','#735032','#fff0b5',s*Math.PI/2)
    }
    this.ship.add(b.mesh(mat))
    const crate=new Batch()
    crate.plate(0x714a71,0,.8,0,2.7,1.58,2)
    for(const s of [-1,1])crate.box(deep,s*.89,.77,0,.29,1.77,2.15)
    crate.box(brass,0,1.59,0,2.85,.27,2.19)
    const cloth=new T.Group(),ropes=new Batch()
    const colors=[brass,bone,red].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide,flatShading:true}))
    for(let i=0;i<12;i++){
      const a=i*TAU/12
      const panel=new T.Mesh(new T.SphereGeometry(4.58,3,5,a,TAU/12,.073,1.42),colors[i%2?1:i%4?2:0])
      panel.scale.y=.677
      panel.position.y=7.97
      cloth.add(panel)
      const x=-Math.cos(a),z=Math.sin(a)
      ropes.beam(bone,[x,1.48,z*.83],[4.55*x,8.14,z*4.55],.054)
    }
    this.silk.add(cloth,ropes.mesh(mat,false))
    this.parcel.add(crate.mesh(mat),this.silk)
    this.ship.visible=this.parcel.visible=false
    this.root.add(this.ship,this.parcel)
  }
  update(f:Airlift|undefined,time:number){
    if(!f)return
    const t=time-f.start
    this.ship.visible=t>=0&&t<FLIGHT.end
    this.parcel.visible=t>=FLIGHT.release&&t<FLIGHT.land
    if(this.ship.visible){
      const pt=offset(f,f.yaw,(t-FLIGHT.release)*FLIGHT.speed)
      this.ship.position.set(pt.x,f.altitude+.66*Math.sin(t*1.85),pt.z)
      this.ship.rotation.set(.013*Math.sin(t*2.1),-f.yaw,.043*Math.sin(t*.74),'YXZ')
      this.fans.forEach((fan,i)=>fan.rotation.z=t*23*(i?1:-1))
    }
    if(this.parcel.visible){
      const dt=t-FLIGHT.release
      const u=clamp(dt/(FLIGHT.land-FLIGHT.release),0,1)
      const swing=Math.sin(dt*1.98)*(1-u),pt=offset(f,f.yaw,swing*2.3)
      const fall=.8*u+.2*smooth(0,.28,u)
      this.parcel.position.set(pt.x,f.floor+(f.altitude-10-f.floor)*(1-fall),pt.z)
      this.parcel.rotation.set(swing*.09,u*.54,swing*.11)
      this.silk.scale.setScalar(.02+.98*smooth(.38,1.31,dt))
    }
  }
}
