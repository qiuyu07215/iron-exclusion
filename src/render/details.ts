import * as T from 'three'
import { HALF, BRIDGES, type Weather } from '../config/map'
import { Rng } from '../core/math'
import {groundY} from '../world/terrain'
import type {Layout, Scatter} from '../world/layout'
import {Batch,instances} from './geometry'
import {puffTexture} from './textures'

function environmentalHardware(layout:Layout){
  const b=new Batch(),paint=new Batch()
  const r=new Rng(22485)
  for(const p of layout.props){
    const {x,y,z,w,h,d}=p
    switch(p.kind){
      case 'wall':{
        if(w<d)break
        for(let i=0;i<Math.floor(w/5);i++){
          const tx=(i+.5)*5-w/2
          b.box(0x515758,x+tx,y+h*.59,z+d*.501,3.5,.91,.13)
          for(let j=0;j<5;j++)b.box(0xe4ad52,x+tx-1.35+j*.683,y+h*.59,z+d*.509+.09,.32,.79,.086,0,0,-.419)
        }
        break
      }
      case 'lab':case 'mill':case 'depot':case 'flat':{
        const sx=x+w*.5+.18
        for(let i=0;i<2;i++){
          const k=z+d*.365+i*.655
          b.cyl(i===1?0x866553:0x495556,sx,y+h*.46,k,.389,h*1.09,8)
          for(let j=0;j<4;j++)b.cyl(0x313d40,sx,y+h*(j*.218+.15),k,.554,.155,8)
        }
        for(const sign of [-1,1]){
          const left=x+sign*w*.419
          b.box(0x111e26,left,y+h*.577,z+d*.5+.361,2.16,.364,.561)
          paint.box(0xffedbe,left,y+h*.577,z+d*.5+.673,1.826,.151,.071)
        }
        b.box(0x2e393b,x-w*.35,y+h+.84,z+d*.44,.156,2.16,.176)
        b.cyl(0x465457,x-w*.35,y+h+2.06,z+d*.44,.12,3.125,6)
        paint.cyl(0xff5127,x-w*.35,y+h+3.56,z+d*.44,.27,.32,6)
        for(let i=0;i<12;i++){
          const px=x+r.range(-w*.4,w*.418),len=r.range(.31,h*.25)
          b.box(r.pick([0x595d59,0x645f55,0x827865]),px,y+h*.92-len*.5,z-d*.5-.046,r.range(.04,.18),len,.073)
        }
        break
      }
      case 'container':{
        for(const sign of [-1,1]){
          b.box(0x20272c,x-w*.26,y+h*.7,z+sign*d*.536,w*.186,.615,.07)
          for(let j=0;j<5;j++)b.box(0xc6c3b2,x-w*.328+j*.36,y+h*.7,z+sign*d*.548,j===0?.21:.14,.268,.09)
        }
        break
      }
      case 'arch':{
        if(p.variant!==1)break
        for(let i=0;i<7;i++)b.box(0x363e44,x-22+i*3.3,y+h+.81,z+.978,.164,1.94,.154)
        b.box(0xad7a35,x-12,y+h+1.72,z+.98,20,.133,.127)
        for(let i=0;i<9;i++)b.box(i%3===0?0xe5ad60:0x4d4842,x-22+i*2.5,y+h-.34,z+1.79,.28,.306,.179)
        for(const dx of [-6,-18]){
          b.box(0x1b2a2d,x+dx,y+h-2.28,z,2.35,.61,1.314)
          paint.box(0xffe6a4,x+dx,y+h-2.62,z,2.033,.168,1.059)
        }
        break
      }
    }
  }
  const group=new T.Group()
  group.add(b.mesh(new T.MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.73}),false))
  group.add(paint.mesh(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false))
  return group
}
export function decorate(layout:Layout,root:T.Group,bins:(list:Scatter[],cell:number)=>Iterable<Scatter[]>){
  root.add(environmentalHardware(layout))
  const r=new Rng(411)
  const tuft=new Batch()
  for(let i=0;i<12;i++){
    const a=r.range(0,Math.PI*2)
    tuft.cyl(r.pick([0xc19d60,0x9e8c54,0x716c3d,0xd6ba77]),Math.sin(a)*.184,.221,Math.cos(a)*.184,.071,r.range(.35,.967),3,.01,r.range(-.34,.43),a,.36)
  }
  const points=[]
  for(const px of [-1,1]){
    for(let j=0;j<1580;j++){
      const x=px*r.range(7.796,11.22)+r.pick(BRIDGES),z=r.range(24-HALF,HALF-24)
      if(Math.abs(z+102)<31||layout.index.blocked(x,z,.36))continue
      points.push({x,y:groundY(x,z)-.067,z,size:r.range(.377,1.11),angle:r.range(0,6),tone:r.next()})
    }
  }
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  const geo=tuft.geometry(),details=[]
  for(const group of bins(points,104)){
    const mesh=instances(geo,mat,group)
    mesh.userData.center=mesh.boundingSphere!.center
    root.add(mesh);details.push(mesh)
  }
  return details
}

// Pools of light are surface decals. Streetlights do not require a point light per post.
export function streetLighting(layout:Layout,weather:Weather){
  const lamps=new T.Group()
  if(weather!=='night'&&weather!=='rain'&&weather!=='mist')return lamps
  const map=puffTexture()
  const cone=new T.PlaneGeometry(1,1)
  const pool=new T.MeshBasicMaterial({map,color:0xffb146,transparent:true,depthWrite:false,opacity:weather==='night'?.53:.24,blending:T.AdditiveBlending,toneMapped:false})
  const light=new T.SpriteMaterial({map,color:0xffd79c,opacity:.88,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
  for(const p of layout.props){
    if(p.kind==='lamp'){
      const x=p.x+(p.variant===1?-2.73:2.73)
      const s=new T.Sprite(light)
      s.scale.set(4.92,3.1,1)
      s.position.set(x,p.y+p.h+.71,p.z);lamps.add(s)
      const ground=new T.Mesh(cone,pool)
      ground.rotation.x=-Math.PI/2
      ground.position.set(x,groundY(x,p.z)+.173,p.z)
      ground.scale.set(13,16,1);lamps.add(ground)
    }
  }
  return lamps
}
