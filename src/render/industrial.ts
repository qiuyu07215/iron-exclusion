import * as T from 'three'
import type {Prop} from '../world/layout'
import { PORTS } from '../config/map'
import { Batch, type Tint, shape } from './geometry'
import { TAU } from '../core/math'
import { frontier } from './frontier'
import { signTexture } from './textures'
const steel=0x414c50, trim=0x697477, black=0x253036, concrete=0xb6afa0, oxide=0x914f35, yellow=0xe8a536, snow=0xe0e0cb
const windows=[0x233a40,0x365660,0x18252d,0x82a3a1,0xf7ce88]
const containers=[0xaf522f,0x305761,0xc58c32,0x6c7972,0x903f2c,0x4d757b,0x7d8069,0x935538]

export function sign(parent:T.Object3D,x:number,y:number,z:number,w:number,h:number,text:string,sub:string,base='#b45225',fg='#fff4cf',rotation=0,stripes=false) {
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:signTexture(text,base,fg,sub,stripes),toneMapped:false}))
  mesh.position.set(x,y,z);mesh.rotation.y=rotation
  parent.add(mesh)
  return mesh
}

export function freight(b:Batch,w:number,h:number,d:number,color:Tint,offset=0){
  const y=offset+h*.5
  b.box(color,0,y,0,w,h,d)
  for(const s of [-1,1]){
    for(let i=1;i<17;i++)b.box(color,w*(i/17-.5),y,d*.505*s,.15,h*.94,.17)
    for(const x of [-1,1])b.box(black,x*w*.49,y,d*.497*s,.22,h,.2)
    for(const yy of [-1,1])b.box(steel,0,y+yy*h*.47,s*d*.52,w,.16,.17)
    for(let j=-1;j<=1;j++)b.box(trim,s*(w*.5+.04),y,j*d*.28,.12,h*.89,.11)
    b.box(snow,w*.26,y+h*.17,d*.515*s,w*.22,.53,.1)
    for(let j=0;j<3;j++)b.box(yellow,-w*.42+j*.42,y-h*.3,d*.52*s,.25,.6,.08,0,0,-.45)
  }
}
function door(b:Batch,x:number,z:number,w:number,h:number){
  b.box(black,x,h*.5,z,w,h,.32)
  for(let n=1;n<8;n++)b.box(steel,x,h*n/8,z+.21,w*.91,h*.108,.22)
  b.box(yellow,x,h,z+.25,w+.6,.31,.26)
  for(const s of [-1,1]){
    b.box(trim,x+s*w*.5,h*.5,z+.24,.34,h,.4)
    for(let j=0;j<4;j++)b.box(yellow,x+s*w*.5,j*.72+.45,z+.47,.35,.31,.04)
  }
}
export function warehouse(b:Batch,w:number,h:number,d:number,type:number,lab=false) {
  const body=lab?0xc4cbc0:[0x969589,0xab977a,0x78898a,0x737975][type%4]
  const accent=lab?0x257985:[oxide,0xb65d35,0x38616b,0xbb7d39][type%4]
  b.box(body,0,h*.5-1,0,w,h+2,d)
  b.box(steel,0,.4,0,w+.5,2.8,d+.55)
  b.box(trim,0,h,0,w+1,.72,d+.95)
  b.box(steel,0,h+.57,0,w*.94,.54,d*.96)
  for(const s of [-1,1]){
    const z=s*d*.5
    b.box(accent,0,h-.65,z,w,.9,.27)
    b.box(black,0,h*.72,z,w*.91,h*.19,.32)
    const count=Math.max(5,Math.floor(w/3.2))
    for(let i=0;i<count;i++){
      const x=w*.92*((i+.5)/count-.5)
      b.box(windows[(i+type)%5===4?1:(i+type)%5],x,h*.72,z,w*.84/count,h*.147,.44)
    }
    for(let i=-2;i<=2;i++){
      const x=w*i*.246
      b.box(lab?snow:steel,x,h*.5,z,.54,h+.26,.87)
      b.box(lab?accent:oxide,x,1.1,z,.68,2.6,1.05)
    }
    b.box(accent,s*w*.5,h*.55,0,.45,1.5,d)
    for(let i=-3;i<=3;i++)b.box(lab?snow:trim,s*w*.5,h*.5,d*i*.15,.6,h-.4,.4)
    b.box(black,s*w*.5,h*.73,0,.36,h*.18,d*.84)
    for(let i=-3;i<=3;i++)b.box(windows[(i+4)%4],s*(w*.5+.1),h*.73,d*i*.117,.37,h*.15,d*.108)
  }
  if(lab){
    b.box(snow,0,h*.3,d*.52,w*.9,h*.46,3)
    b.box(black,0,h*.36,d*.56,w*.88,h*.19,1.4)
    b.box(accent,-w*.38,h*.58,d*.56,w*.09,h*.87,2)
    b.box(0x7ff6fd,-w*.38,h*.62,d*.59,w*.035,h*.68,.65)
  }else{
    door(b,-w*.245,d*.5+.11,Math.min(10,w*.34),Math.min(h*.59,7.5))
    b.box(trim,-w*.25,h*.61,d*.5+1,w*.45,.28,2.5,.04)
  }
  for(let i=0;i<3;i++){
    const x=w*(.08+i*.132)
    b.box(concrete,x,h+1.38,-d*.18,w*.11,1.7,d*.22)
    b.cyl(black,x,h+2.3,-d*.18,Math.min(w*.1,d*.19),.25,10)
  }
  if(type%2===0&&!lab){
    for(let i=0;i<4;i++){
      b.box(trim,-w*.36+i*w*.24,h+.97,d*.21,w*.216,1.55,d*.36)
      b.box(0x485a5e,-w*.36+i*w*.24,h+1.79,d*.21,w*.219,.17,d*.36,.08)
    }
  }
}
export function chimney(b:Batch,w:number,h:number,variant:number){
  b.cyl(variant%2===0?concrete:oxide,0,h*.49-1,0,w,h+2,16,.73)
  b.cyl(black,0,h,0,w*.77,.48,16)
  for(let k=0;k<5;k++){
    const t=.55+k*.1
    b.cyl(k%2?0xe4dacc:0xb34a2e,0,h*t,0,w*(1.05-t*.27),h*.097,16,.978)
  }
  for(let j=0;j<5;j++){
    const t=.13+j*.184
    b.cyl(steel,0,h*t,0,w*(1.22-t*.28),.44,16)
  }
  b.box(black,w*.45,h*.4,0,.26,h*.84,.26,0,0,.021)
  b.box(0xff5134,0,h+.61,0,.4,.8,.4)
}
export function cooler(b:Batch,w:number,h:number){
  const curve=[
    new T.Vector2(.49,-.04),new T.Vector2(.49,.06),new T.Vector2(.4,.26),
    new T.Vector2(.32,.49),new T.Vector2(.293,.65),new T.Vector2(.292,.73),
    new T.Vector2(.312,.89),new T.Vector2(.34,1),new T.Vector2(.305,1),new T.Vector2(.277,.76)
  ]
  const g=shape('cooling',()=>new T.LatheGeometry(curve,32))
  b.add(g,0xb8b2a2,0,0,0,w,h,w)
  b.cyl(steel,0,h*.994,0,w*.693,h*.019,32)
  b.cyl(black,0,h*1.005,0,w*.605,.1,32)
  b.cyl(oxide,0,h*.905,0,w*.633,h*.03,32,1.022)
  b.cyl(oxide,0,h*.959,0,w*.668,h*.028,32,1.02)
  b.cyl(steel,0,h*.07,0,w*1.018,h*.11,32,.96)
  for(let i=0;i<22;i++){
    const a=i/22*TAU
    b.box(concrete,w*.49*Math.sin(a),h*.07,w*.49*Math.cos(a),1,h*.19,1,0,a,.29)
  }
}
export function crane(b:Batch,h:number,side=1){
  const c=0xe39931
  b.box(steel,0,.6,0,6.7,3.6,6.7)
  for(const s of [-1,1]){
    for(const t of [-1,1])b.box(c,s*1.65,h*.5,t*1.65,.49,h,.49)
    for(let i=0;i<7;i++){
      const y=h*(i/7),end=h*((i+1)/7)
      b.beam(c,[s*1.65,y,-1.65],[s*1.65,end,1.65],.22)
      b.beam(c,[-1.65,y,s*1.65],[1.65,end,s*1.65],.22)
      b.box(steel,0,end,s*1.65,3.71,.23,.31)
    }
  }
  b.cyl(steel,0,h,0,6.5,1.75,12)
  b.box(c,-side*3.7,h+1,0,6.3,3.6,4)
  b.box(black,side*1.8,h+1.5,1,4,3,3.65)
  b.box(c,side*1.8,h+3.28,1,4.3,.46,3.9)
  const len=h*.93
  b.box(c,side*len*.3,h+3.8,0,len*1.38,.67,2.9)
  for(const s of [-1,1]){
    b.box(c,side*len*.3,h+6,s*1.15,len*1.38,.42,.46)
    for(let i=0;i<14;i++)b.box(c,side*len*(-.336+i*.098),h+4.8,s*1.15,.26,3.16,.26,0,0,i%2?.86:-.86)
    b.beam(black,[0,h+11,0],[len*(s===1?.95:-.36)*side,h+6,0],.13)
  }
  b.box(steel,0,h+7.3,0,.55,8,.64)
  b.box(black,len*.7*side,h*.82,0,.13,h*.36+8,.13)
  b.box(c,len*.7*side,h*.64-3,0,1.1,1.8,1.1)
}
export function pylon(b:Batch,h:number){
  for(let k=0;k<4;k++){
    const s=k%2===0?1:-1,t=k<2?1:-1
    b.beam(steel,[3*s,-1,3*t],[s,h,t],.52)
    for(let i=0;i<5;i++){
      const x=3-i*.4,y=h*i/5
      b.beam(trim,[s*x,y,t*x],[(k%2?-1:1)*s*(x-.4),y+h/5,(k%2?1:-1)*t*(x-.4)],.27)
    }
  }
  for(let i=0;i<3;i++){
    b.box(steel,0,h-i*4,0,10+i*3,.57,1.5)
    for(const s of [-1,1])b.cyl(concrete,s*(4.7+i*1.5),h-i*4-1,0,.63,1.7,8)
  }
}
export function wreck(b:Batch,w:number,h:number,d:number){
  b.plate(0x493931,0,h*.27,0,w,h*.55,d,.11,.9,.08,.03,.08)
  b.plate(oxide,-w*.13,h*.61,0,w*.56,h*.44,d*.74,.12,.82,.08,0,-.1)
  b.box(black,-w*.22,h*.86,0,w*.24,h*.08,d*.46,.14)
  for(const s of [-1,1])for(let i=-2;i<=2;i++)b.cyl(steel,w*i*.17,h*.16,d*s*.46,h*.49,.4,8,1,Math.PI*.5)
  b.box(oxide,w*.36,h*.62,0,w*.24,.24,d*.7,.1,.1,.42)
}
function residence(b:Batch,w:number,h:number,d:number,type:number,low:boolean){
  b.box([0xb1a188,0xc0ac8e,0x807f72,0x988470][type%4],0,h*.5-1,0,w,h+2,d)
  b.box(steel,0,h,0,w+.9,.85,d+1)
  b.box(black,0,.5,0,w+.5,2,d+.5)
  const levels=low?2:Math.floor(h/4)
  for(const s of [-1,1])for(let j=0;j<levels;j++){
    const y=2.75+j*(h-1)/levels
    b.box(0x746e61,0,y-1,s*d*.5,w,.22,.36)
    for(let i=-2;i<=2;i++){
      const x=w*.177*i
      b.box(windows[(i+j+type+3)%4],x,y,s*d*.5,w*.105,1.89,.23)
      if((i+j+type)%5===0)b.box(steel,x,y-.95,s*d*.52,w*.14,.51,1.32)
    }
    for(let i=-1;i<=1;i++)b.box(0x2a373a,s*w*.5,y,i*d*.28,.35,1.86,d*.14)
  }
  if(!low){
    for(const s of [-1,1]){
      const stripe=[0x315d67,0x955439,0x985238,0x4a6a60][type%4]
      b.box(stripe,s*w*.49,h*.48,s*d*.161,.89,h*.933,d*.088)
      for(let level=1;level<levels;level++){
        const yy=1.56+level*(h-1)/levels,xx=s*w*.267
        b.box(0x656056,xx,yy,s*(d*.5+.81),w*.327,.45,2.2)
        b.box(level%3===1?stripe:0x928774,xx,yy+.68,s*(d*.5+1.73),w*.313,.96,.28)
        for(const k of [-1,1])b.box(steel,xx+k*w*.15,yy+.77,s*(d*.5+.91),.14,1.11,1.9)
        if((type+level)%3===0)b.box(0xc8bc9e,xx*.28,yy+.28,s*(d*.5+.517),1.8,1.36,1.1)
      }
      b.box(steel,0,1.49,d*.503*s,4.23,3,.41)
      b.box(stripe,0,3.43,d*.537*s,5.46,.48,2.25)
    }
  }
  if(low){
    for(const s of [-1,1])b.box(0x8d5946,0,h+.92,s*d*.25,w+1,.74,d*.55,s*.25)
  }else{
    b.box(0xa09886,w*.26,h+1.32,0,w*.36,2.5,d*.46)
    b.cyl(steel,-w*.3,h+2,0,.21,6,6)
    b.box(oxide,-w*.3,h+4,0,3.4,.23,.23)
  }
}
export function industry(b:Batch,p:Prop,root:T.Object3D) {
  const {kind,x,y,z,w,h,d,variant:v}=p
  b.origin(x,y,z)
  switch(kind){
    case 'excavator':case 'hoist':case 'dish':case 'hulk':case 'dock':case 'glass':case 'solar':case 'heliostat':
      frontier(b,p)
      if(kind==='hulk')for(const s of [-1,1])sign(root,x-w*.235,y+14,z+s*d*.31,8,2.4,v?'TETHYS':'ORCA','FERRY 09','#134f52','#ffeab7',s===1?0:Math.PI)
      if(kind==='glass')sign(root,x,y+8.7,z+d*.508,6.7,2.3,v?'G-2':'G-1','ORCHARD','#296944')
      if(kind==='excavator')sign(root,x-26,y+8.4,z+7.16,7,2.6,'EX-07','RED SANDS','#752923')
      break
    case 'station':{
      const gate=new T.Group(),frame=new Batch()
      const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.74,metalness:.23})
      gate.position.set(x,y,z)
      gate.rotation.y=Math.abs(x)>100?-Math.sign(x)*Math.PI/2:z>0?Math.PI:0
      frame.box(0x585b56,0,3.5,0,38,16,8.96)
      frame.box(steel,0,11.74,0,39,.94,9.4)
      frame.box(black,0,5,4.54,19.8,10.4,.25)
      for(let j=0;j<11;j++){
        frame.box(j%2?0x586469:0x465256,0,9.39-j*.931,4.783,17.83,.875,.22)
        frame.box(0x2d3537,0,9.8-j*.931,4.899,17.93,.092,.133)
      }
      for(const s of [-1,1]){
        frame.box(0x39454b,s*17,5.41,4.63,3.5,13.21,1.72)
        frame.box(oxide,s*10.27,6.31,4.87,2,14.5,1.98)
        frame.box(steel,s*10.27,13.57,4.87,2.45,.69,2.55)
        frame.box(yellow,s*10.27,12.77,4.87,2.18,.34,2.26)
        for(let j=0;j<7;j++)frame.box(j%2?black:yellow,s*10.27,j*.68+.35,5.92,1.63,.618,.141,0,0,-s*.23)
        frame.box(0x192a30,s*13.34,7.67,4.58,3.55,2.8,.58)
        frame.box(0x526865,s*13.34,7.76,4.91,3.25,1.97,.17)
        for(let i=-1;i<=1;i++)frame.box(steel,s*13.34+i,7.71,5.017,.125,2.47,.214)
        frame.box(steel,s*13.34,9.47,4.99,4.97,.31,2.331)
        frame.box(0x222c32,s*.09,5.13,4.96,.189,10,.17)
        frame.box(yellow,s*8.476,5.13,4.96,.21,10,.162)
        frame.cyl(steel,s*12.47,13.89,2.76,.141,6.14,6)
        frame.box(yellow,s*12.47,16.78,2.76,.546,.63,.45)
      }
      frame.box(black,0,11.48,5.02,18.21,2.56,1.33)
      sign(gate,0,11.47,5.71,7.46,2.52,'EXIT '+PORTS[v].tag,'SECTOR 17','#24393a','#f7e9bb')
      sign(gate,0,5.09,5.096,6.3,2.63,'17','TRANSIT','#96542c','#ffe0a6',0,true)
      gate.add(frame.mesh(metal))
      root.add(gate)
      break
    }
    case 'container':
      freight(b,w,h>6?h*.5:h,d,containers[v%8])
      if(h>6)freight(b,w,h*.5,d,containers[(v+2)%8],h*.5)
      break
    case 'depot':case 'mill':case 'lab':
      warehouse(b,w,h,d,v,kind==='lab')
      if(kind==='mill'){
        b.cyl(steel,-w*.34,h+3.7,0,2.6,8,9)
        b.cyl(oxide,-w*.23,h+4,0,2.1,9,9)
      }
      if(kind!=='lab')sign(root,x+w*.238,y+h*.397,z+d*.5+.52,Math.min(10,w*.34),Math.min(3.65,h*.27),kind==='mill'?'IRON':'D-0'+(v+1),kind==='mill'?'FOUNDRY':'WAREHOUSE',kind==='mill'?'#993f24':'#34484b')
      else sign(root,x+w*.165,y+h*.35,z+d*.56+.85,10,3.5,'N / 0','RESEARCH','#135b64')
      break
    case 'flat':case 'house':residence(b,w,h,d,v,kind==='house');break
    case 'stack':chimney(b,w,h,v);break
    case 'cooler':cooler(b,w,h);break
    case 'crane':crane(b,h,v%2===0?1:-1);break
    case 'pylon':pylon(b,h);break
    case 'wreck':wreck(b,w,h,d);break
    case 'tower':
      b.box(concrete,0,h*.43-1,0,w*.72,h*.86+2,d*.74)
      b.box(steel,0,h*.8,0,w*1.16,h*.12,d*1.18)
      b.box(0x223b43,0,h*.91,0,w,h*.19,d)
      b.box(oxide,0,h,0,w*1.1,1.11,d*1.1)
      for(let j=-2;j<=2;j++)b.box(trim,j*w*.24,h*.91,0,.45,h*.21,d+.25)
      b.box(steel,-w*.27,h+3,0,.28,7,.25)
      b.box(0xfc5244,-w*.27,h+6.6,0,.37,.45,.37)
      b.box(oxide,-w*.18,h*.43,d*.38,w*.09,h*.76,.3)
      break
    case 'silo':
      b.cyl(0xa6a798,0,h*.5-1,0,w,h+2,16)
      b.cyl(steel,0,h+.56,0,w*1.07,1.58,16,.62)
      for(let i=1;i<=4;i++)b.cyl(i===3?oxide:trim,0,i*h*.23,0,w*1.027,i===3?1.23:.21,16)
      b.box(steel,0,h*.5,w*.51,.54,h,.31)
      break
    case 'dome':
      b.cyl(steel,0,3.2,0,w,9,24)
      b.sphere(0xbcc9bc,0,5,0,w,h*1.67,w)
      for(let i=0;i<6;i++)b.ring(trim,0,5,0,w*.502,.013,0,i*Math.PI/6,0,32)
      b.cyl(0x299ba5,0,8,0,w*1.026,1.4,32)
      break
    case 'radar':
      pylon(b,h-7)
      b.cyl(steel,0,h-5,0,w*.8,3,12)
      b.cyl(0xa9b6af,0,h,0,w,5,18,1.66,-.85,.26)
      b.beam(steel,[0,h,0],[0,h+6,-9],.68)
      b.box(oxide,0,h+6,-9,1.84,1.84,1.84)
      break
    case 'arch':
      b.box(steel,0,h*.5-1,0,w,h+2,d)
      b.box(oxide,0,h*.51,d*.52,w*.77,h*.88,.4)
      for(let i=0;i<4;i++)b.box(yellow,0,i*.86+1,d*.56,w*.72,.35,.15,0,0,.16)
      if(v===1){
        b.box(steel,-12,h-1,0,25,2.2,3.5)
        b.box(yellow,-12,h-1,1.82,24,.27,.11)
        b.beam(trim,[0,h-6,0],[-6,h-1,0],1,2)
        b.beam(trim,[-24,h-6,0],[-18,h-1,0],1,2)
        sign(root,x-12,y+h-1,z+1.94,9,3.4,z>200?'01 ↑':z>0?'R-01':'NORTH',z>0?'FOUNDRY':'RELAY STATION','#293e42')
      }
      break
    case 'board':
      for(const side of [-1,1])b.box(steel,side*w*.31,h*.51,0,.27,h+2,.27)
      b.box(black,0,h*.75,0,w,h*.53,.36)
      sign(root,x,y+h*.75,z+.2,w*.98,h*.52,v===1?'回收站':v===2?'↑ 01':'← 02',v===1?'SALVAGE':'DISTRICT','#a3562e')
      break
    case 'wall':
      b.box(0x989589,0,h*.5-1,0,w,h+2,d)
      b.box(trim,0,h,0,w+.25,.35,d+.24)
      for(let j=-2;j<=2;j++)b.box(steel,j*w*.24,h*.45,j*d*.24,Math.min(w+.43,.72),h+1,Math.min(d+.4,1.8))
      break
    case 'gate':
      b.box(black,0,h*.5-1,0,3,h+2,3)
      b.box(trim,0,h*.55,0,3.3,h*.65,3.3)
      b.box(yellow,0,h*.85,0,3.56,.68,3.6)
      b.cyl(steel,0,h+.28,0,3.61,1.2,8)
      break
    case 'rail':
      b.box(steel,0,.7,0,.5,1.32,d)
      b.box(yellow,0,1.51,0,.74,.26,d)
      for(let i=-5;i<=5;i++)b.box(black,0,.63,i*4.4,1,2,.46)
      break
    case 'lamp':{
      const s=v===1?-1:1
      b.cyl(steel,0,h*.5-.2,0,.32,h+1,6,.71)
      b.box(yellow,0,1,0,.42,1.3,.42)
      b.beam(steel,[0,h,0],[s*2.4,h+1,0],.21)
      b.box(steel,s*2.7,h+1,0,1.8,.36,.76)
      b.box(0xffedb6,s*2.7,h+.77,0,1.52,.19,.64)
      break
    }
  }
}
