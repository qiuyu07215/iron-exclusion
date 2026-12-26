import * as T from 'three'
import {TAU} from '../core/math'
import {Batch,wheelCircle} from './geometry'
import {Mount, type Rig, rubber,side,ink,navy,grey,edge,hazard,steelMix,half,clamps} from './rig'
type Path={x:number;z:number;width:number;depth:number;r:number}
function hub(b:Batch,p:Path,s:number,n:number) {
  const {x,r,width:w,depth:d,z:z0}=p
  const gap=(d-2*r)/(n-1)
  b.plate(rubber,x,r+.055,z0,w*.96,r*1.85,d-r*.88,.1,1)
  b.box(ink,x,r+.08,z0,w*.88,r*1.36,d-r*1.06)
  for(let i=0;i<n;i++){
    const z=z0+gap*(i-(n-1)/2),c=i===0||i===n-1
    const rr=Math.min(r*.87,gap*.48)
    const y=c?r+.073:rr+.15
    const xx=x+s*w*.44
    b.cyl(ink,xx,y,z,rr*2,.23,16,1,0,0,half)
    b.cyl(c?edge:side,xx+s*.14,y,z,rr*1.76,.11,16,.94,0,0,half)
    b.cyl(c?side:ink,xx+s*.2,y,z,rr*1.39,.05,14,1,0,0,half)
    b.cyl(c?hazard:grey,xx+s*.238,y,z,rr*.81,.1,10,.82,0,0,half)
    b.cyl(navy,xx+s*.29,y,z,rr*.4,.07,8,1,0,0,half)
    wheelCircle(b,grey,xx+s*.25,y,z,rr*.55,6)
    b.beam(steelMix(c),[xx+s*.04,y,z],[xx+s*.04,r*1.8,z+.24],.15)
  }
}
function treadGeometry(tier:number){
  const b=new Batch()
  b.box(rubber,0,0,0,.99,.129,.28)
  b.box(side,0,.069,0,1.02,.056,.147)
  b.box(ink,0,.104,0,.69,.024,.128)
  for(const s of clamps){
    b.box(0x61645c,s*.464,.086,0,.114,.048,.24)
    b.box(steelMix(false),s*.518,.023,0,.075,.155,.21)
  }
  if(tier===3){
    for(const s of clamps)b.box(0x389595,s*.414,.129,0,.328,.12,.179,0,s*.25)
  }else if(tier)b.box(tier===1?0x4b8fa9:hazard,0,.127,0,.55,.047,.086)
  return b.geometry()
}

export function tracks(rig:Rig,id?:string){
  const part=new Mount('drive',id)
  const {r,width,sideX,d,heavy,light}=rig
  const {tier,accent}=part
  const geo=treadGeometry(tier)
  const blocks:{paths:Path[];counts:number[];belt:T.InstancedMesh}[]=[]
  for(const s of clamps){
    const group=part.piece(s*1.29,0,0)
    const base=new Batch(),lit=new Batch()
    const paths:Path[]=[],counts:number[]=[]
    const x=sideX*s
    for(let i=0;i<(heavy?2:1);i++){
      const path={x,z:heavy?(i-.5)*d*.518:0,width,depth:heavy?d*.456:d*.964,r}
      paths.push(path)
      counts.push(Math.round((2*(path.depth-2*r)+TAU*r)/.306))
      const n=heavy?4:light?6:7
      hub(base,path,s,n)
      if(!tier)continue
      const xx=x+s*(width*.44+.32)
      const span=(path.depth-2*r)/(n-1)
      for(let j=0;j<n;j++){
        const z=path.z+span*(j-(n-1)*.5)
        const rad=Math.min(r*.87,span*.48)
        const y=j===0||j===n-1?r+.073:rad+.15
        base.cyl(tier===3?0x3c7270:tier===2?0x905228:0x386783,xx,y,z,rad*1.36,.128,10,.9,0,0,half)
        lit.cyl(accent,xx+s*.085,y,z,rad*.73,.056,8,1,0,0,half)
        if(tier===2||tier===3)base.ring(tier===3?0x81b9b4:hazard,xx+s*.09,y,z,rad*.69,.138,0,half,0,12)
        if(tier===3)for(let k=0;k<3;k++){
          const a=k*TAU/3
          base.box(0x9ac0b3,xx+s*.154,y+Math.sin(a)*.154,z+Math.cos(a)*.154,.081,.131,.304,-a-.22)
        }
      }
    }
    const belt=new T.InstancedMesh(geo,part.metal,counts.reduce((a,b)=>a+b,0))
    belt.castShadow=true;belt.receiveShadow=true;belt.frustumCulled=false
    belt.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(belt,base.mesh(part.metal))
    if(lit.count)group.add(lit.mesh(part.lit,false,false))
    blocks.push({paths,counts,belt})
  }
  const axes=new T.Object3D()
  part.pose=(_time,travel,turn)=>{
    for(const {paths,counts,belt} of blocks){
      let index=0
      paths.forEach((path,k)=>{
        const {x,z,width:w,depth:d,r}=path
        const straight=d-r*2,arc=Math.PI*r
        const n=counts[k],len=straight*2+arc*2
        const distance=travel+turn*x
        const v=axes
        v.scale.set(w,1,len/n/.302)
        for(let j=0;j<n;j++){
          let t=((j*len/n-distance)%len+len)%len
          let y=0,depth=0,angle=0
          if(t<straight){y=r;depth=t-straight*.5}
          else if(t<straight+arc){angle=(t-straight)/r;y=r*Math.cos(angle);depth=straight*.5+r*Math.sin(angle)}
          else if(t<straight*2+arc){y=-r;depth=straight*1.5+arc-t;angle=Math.PI}
          else {t-=straight*2+arc;angle=Math.PI+t/r;y=r*Math.cos(angle);depth=-straight*.5+r*Math.sin(angle)}
          v.position.set(x,y+r+.125,z+depth)
          v.rotation.x=angle;v.updateMatrix()
          belt.setMatrixAt(index++,v.matrix)
        }
      })
      belt.instanceMatrix.needsUpdate=true

      if(!travel&&!turn)belt.computeBoundingSphere()
    }
  }
  part.pose(0,0,0,0,0)
  return part.assemble()
}
