import * as T from 'three'
import { Rng, TAU } from '../core/math'
import { Batch, instances, stoneShape } from './geometry'
import { chimney, cooler, crane, freight, pylon, sign, warehouse } from './industrial'
import { grassPatch, smokeColumns } from './landscape'
import { mountains } from './sky'
import { platform, stageFloor } from './stageGround'
import { puffTexture, weatheredTexture } from './textures'

const gold=0xdd902a,dark=0x243239,steel=0x515c5f,black=0x121e25
function cable(b:Batch,a:number[],c:number[],fall:number,color=black,width=.056){
  let last=a
  for(let i=1;i<=22;i++){
    const t=i/22
    const p=[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t-4*t*(1-t)*fall,a[2]+(c[2]-a[2])*t]
    b.beam(color,last,p,width);last=p
  }
}
function fence(b:Batch,x:number,y:number,z:number,length:number,posts:number) {
  b.box(steel,x,y+.33,z,length,.76,.53)
  for(let j=0;j<posts;j++){
    const px=x+length*(j/(posts-1)-.5)
    b.box(dark,px,y+1.073,z,.115,2.103,.133)
    if(j%3===0)b.box(gold,px,y+1.656,z,.142,.375,.148)
  }
  for(const h of [1.23,1.75,2.11])b.box(h>2?gold:dark,x,y+h,z,length,.081,.114)
}
function railing(b:Batch,x:number,y:number,z:number,size:number) {
  b.box(steel,x,y,z,size,.348,1.27)
  for(let i=0;i<size/2;i++)b.box(dark,x-size*.5+i*2,y+.5,z+.596,.072,1.14,.079)
  b.box(gold,x,y+1,z+.598,size,.067,.101)
}
export function exclusionBackdrop(scene:T.Scene) {
  const r=new Rng(4782)
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:weatheredTexture(.68),roughness:.8,metalness:.14})
  const b=new Batch(),front=new Batch(),glow=new Batch()
  scene.add(stageFloor(false))
  const skyline=mountains(295,-61,.39)
  scene.add(skyline)
  for(let j=0;j<64;j++){
    const x=r.range(-152,152),z=r.range(-164,-92),w=r.range(5,15),h=r.range(4,19)
    b.box(steel,x,-12+h*.5,z,w,h,w)
    if(r.chance(.38))b.cyl(dark,x,h-11,z,1.74,9,7)
  }
  const columns:{x:number;y:number;z:number;size:number}[]=[]
  for(const [x,z,w,h] of [[-23,-63,3.24,31],[-16,-61,2.84,26],[-4,-77,2.2,22],[32,-78,4.3,29],[38,-82,3.3,37]]){
    chimney(b.origin(x,-9,z),w,h,0)
    columns.push({x,y:h-9,z,size:w*.741})
  }
  cooler(b.origin(28,-9,-81),19,24)
  cooler(b.origin(42,-10,-97),24,32)
  columns.push({x:28,y:15,z:-81,size:6.7},{x:42,y:22,z:-97,size:6.5})
  pylon(b.origin(2.6,-8,-66),13)
  pylon(b.origin(-31,-5,-37),23)
  pylon(b.origin(13,-7,-45),10)
  warehouse(b.origin(-21,-8,-48),32,13,19,1)
  warehouse(b.origin(14,-11,-57),26,15,18,2)
  warehouse(b.origin(30,-12,-35),23,20,20,3)
  crane(b.origin(-18,-11.6,-40),15.8,1)
  crane(b.origin(38,-10.3,-53),16.2,-1)
  b.origin(0,-4.72,0)
  for(const i of [-1,0,1]){
    cable(b,[2.6+i*4,10.7,-66],[13+i*4,7.46,-45],1.2,black,.07)
    cable(b,[2.6+i*4,10.7,-66],[-31+i*4,17.68,-37],3.57,black,.084)
    cable(b,[13+i*4,7.46,-45],[43+i*4,12,-42],1.76,black,.061)
  }
  for(let i=0;i<3;i++){
    const y=2.4+i*.836
    b.cyl(i===1?0x8e5439:steel,4,y,-21,.713,58,12,1,0,0,Math.PI*.5)
    for(let j=0;j<14;j++)b.cyl(dark,j*4.2-23,y,-21,.883,.254,12,1,0,0,Math.PI*.5)
  }
  for(let i=-3;i<=4;i++){
    b.box(dark,i*7,1.9,-21,1.12,9,1.24)
    b.box(steel,i*7,5.35,-21,1.41,2.11,1.76)
  }
  railing(b,0,4.97,-21,56)
  // Service gantry, suspended cables, hoist and maintenance ladders.
  for(const x of [-10.8,14.02]){
    front.box(dark,x,7,-10,1.36,14,1.28)
    front.box(gold,x+.23,6.52,-9.31,.42,12,.16)
    for(let j=0;j<8;j++){
      front.box(steel,x,j*1.98,-10,1.65,.147,1.53)
      front.beam(steel,[x-.598,j*1.96,-9.24],[x+.645,j*1.96+1.865,-9.24],.115)
    }
    front.box(black,x,8.76,-10,4.5,.283,1.55)
    for(let j=0;j<4;j++)glow.box(0xffc36b,x-1+j*.61,8.619,-9.345,.481,.23,.036)
  }
  front.box(steel,0,13.54,-10.72,35,1.97,2)
  cable(front,[-10,11,-10],[16,11.8,-10],2.51,black,.042)
  cable(front,[-10,11.3,-10],[16,11.8,-10],2.19,black,.021)
  cable(front,[14,8.56,-10],[19,4.95,-23],1.96,black,.046)
  fence(front,0,-.821,-9.07,30,18)
  for(const x of [-9.29,9.688]){
    front.box(steel,x,.84,-6.5,2.61,1.89,1.307)
    for(let i=0;i<7;i++)front.box(i%2?gold:black,x-1.19+i*.354,1.19,-5.811,.27,.61,.06,0,0,-.32)
  }
  freight(front.origin(-8,0,-4.27),4.6,1.973,2.024,0x8b4b38)
  freight(front.origin(11.15,0,-5.02),4.82,2.276,2.16,0x395769)
  freight(front.origin(11.32,2.28,-5.1),4.7,2.22,2.11,0xa36232)
  front.origin()
  for(let i=0;i<4;i++){
    const x=7.05+i*1.1
    front.box(0x665548,x,.425,-6.94,1.019,.85,1.456)
    front.box(0x302d29,x,.803,-6.945,1.02,.063,1.517)
  }
  for(let i=0;i<410;i++){
    const x=r.range(-11,11),z=r.range(-9,7)
    if(Math.abs(x)<5.88&&z<4&&z>-4.86)continue
    const s=r.chance(.06)?r.range(.16,.55):r.range(.028,.14)
    front.add(stoneShape,r.pick([0x887b69,0x74695b,0x52565a]),x,s*.14,z,s*1.2,s*.68,s,.33,r.range(0,4))
  }
  const patches=[]
  for(let j=0;j<163;j++){
    const x=r.range(-12,12),z=r.range(-8,5)
    if(Math.abs(x)<5.23&&z>-6.05)continue
    patches.push({x,y:.01,z,size:r.range(.34,1.14),angle:r.next()*TAU,tone:r.next()})
  }
  scene.add(instances(grassPatch(),new T.MeshLambertMaterial({vertexColors:true}),patches,true))
  scene.add(b.mesh(mat,false,true),front.mesh(mat),glow.mesh(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),false,false))
  const smoke=smokeColumns(scene,columns,0x72523d,.327)
  return smoke
}

export function hangarBackdrop(scene:T.Scene){
  scene.add(stageFloor(true))
  const b=new Batch(),glow=new Batch()
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:weatheredTexture(.7),roughness:.68,metalness:.31})
  const lamps=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  platform(b,glow)
  const cool=0xb7e4f5,amber=0xffbf64
  for(const s of [-1,1]){
    b.box(steel,s*12,5.5,-11.72,13,14,1.66)
    b.box(dark,s*5.789,5.61,-11.12,.85,13.5,1.58)
    glow.box(amber,s*5.56,5.36,-10.305,.097,10.49,.065)
    for(let i=0;i<5;i++)b.box(black,s*(7+i*2.21),5.481,-10.768,.291,11.28,.516)
    b.box(0x38494d,s*15,5,0,1.65,13,25)
    for(let i=-2;i<=2;i++){
      b.box(dark,s*10.9,5.66,i*5,.685,13,.77)
      glow.box(cool,s*10.45,6.39,i*5,.204,4.87,.32)
      b.box(steel,s*8.82,9.12,i*5,5.55,.62,.786)
      b.beam(steel,[s*10.9,5.18,i*5],[s*6.86,9.08,i*5],.55)
    }
    b.box(dark,s*13.58,5,0,2.18,.31,24)
    for(let i=-3;i<=3;i++)b.box(steel,s*12.6,5.5,i*3,.074,1.35,.08)
    b.box(gold,s*12.6,6.03,0,.107,.11,24)
    for(let i=0;i<8;i++){
      b.box(i%2?gold:black,s*5.76,.415+i*.27,-10.182,.553,.199,.146,0,0,-.19*s)
    }
    for(let i=0;i<3;i++){
      b.cyl(midGrey,s*(8+i*.624),1.42,-8.115,.472,2.81,10)
      b.cyl(gold,s*(8+i*.624),2.73,-8.115,.499,.132,10)
    }
    freight(b.origin(s*10.78,0,-5.53),4.7,2.23,2.11,s===1?0x995632:0x476069)
    b.origin()
    for(let i=0;i<3;i++){
      glow.box(cool,s*3.65,9.1,-6+i*5,6.18,.103,.415)
      b.box(dark,s*3.65,9.26,-6+i*5,6.25,.16,.559)
    }
    glow.box(cool,s*4.77,2.313,-13.02,.153,4.46,.178)
    b.box(dark,s*6.498,.48,-2.83,1.063,.955,1.287)
    glow.box(amber,s*6.498,.943,-2.173,.887,.062,.052)
  }
  b.box(steel,0,10,-11.48,12,6,1.85)
  b.box(black,0,7.618,-10.531,12.45,.676,.549)
  glow.box(cool,0,7.489,-10.189,9.56,.176,.134)
  for(let j=0;j<4;j++){
    b.box(0x66706f,0,6.91-j*.486,-11.57,11.21,.46,.36)
    b.box(dark,0,6.827-j*.486,-11.338,11.21,.088,.14)
  }
  b.box(dark,0,12.16,-1,32,1,28)
  cable(b,[-10.64,10,-8],[6.13,8.4,-8],2.07)
  cable(b,[4.21,10,-8],[9,9,-8],2.43)
  b.box(dark,0,.26,-15.33,28,.526,1.29)
  pylon(b.origin(2,-4,-58),13.91)
  warehouse(b.origin(-10,-4,-73),31,11,18,2)
  chimney(b.origin(13,-6,-97),4.56,24,3)
  sign(scene,-8.469,5.119,-10.099,3.882,1.426,'17','GARAGE','#ac6531')
  sign(scene,8.301,5.314,-10.09,3.953,1.579,'B–4','LIFT','#384648')
  scene.add(b.mesh(mat),glow.mesh(lamps,false,false))
  const lamp=new T.PointLight(0xffb552,65,13,1.82)
  lamp.position.set(5,3,2);scene.add(lamp)
  const left=new T.PointLight(0x86d7ff,84,15,1.88)
  left.position.set(-5,4.6,-1.63);scene.add(left)
  const beam=new T.SpotLight(0xffefcd,264,21,.781,.7,1.8)
  beam.position.set(-1.4,9.44,2.693);scene.add(beam,beam.target)
  return ()=>{}
}
const midGrey=0x607172
export function moteField(root:T.Object3D,col:number){
  const pts=new T.BufferGeometry()
  const r=new Rng(655),positions=new Float32Array(380*3)
  for(let i=0;i<positions.length;i+=3){
    positions[i]=r.range(-15,15)
    positions[i+1]=r.range(-1,9)
    positions[i+2]=r.range(-10,8)
  }
  pts.setAttribute('position',new T.BufferAttribute(positions,3))
  const mat=new T.PointsMaterial({color:col,map:puffTexture(),size:.074,opacity:.69,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
  const obj=new T.Points(pts,mat)
  root.add(obj)
  return (time:number,density:number)=>{
    obj.position.x=Math.sin(time*.148)*1.143
    obj.position.y=Math.cos(time*.272)*.824
    obj.rotation.y=Math.sin(time*.088)*.176
    pts.setDrawRange(0,Math.floor(density*3.8))
  }
}
