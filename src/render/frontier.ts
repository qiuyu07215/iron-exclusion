import * as T from 'three'
import { TAU } from '../core/math'
import { Batch, shape } from './geometry'
import type { Prop } from '../world/layout'

const dark=0x202c31,steel=0x45535a,aged=0x7e897e,oxide=0x9d4f36,cream=0xd6cdb0,amber=0xe7a131,marine=0x287576
function wheel(b:Batch,x:number,y:number,z:number,r:number){
  for(const s of [-1,1]){
    const zz=z+s*r*.17
    b.ring(steel,x,y,zz,r,.061)
    b.ring(amber,x,y,zz,r*.81,.052)
    for(let i=0;i<12;i++){
      const a=i*TAU/12,dx=r*Math.cos(a),dy=r*Math.sin(a)
      b.beam(aged,[x,y,zz],[x+dx,y+dy,zz],r*.048)
      if(s>0)b.box(i%3===0?amber:oxide,x+dx,y+dy,z,2.63,2.97,6.13,0,0,a-.36)
    }
  }
  b.cyl(dark,x,y,z,r*.44,r*.62,12,1,Math.PI/2)
  b.cyl(amber,x,y,z,r*.293,r*.66,12,1,Math.PI/2)
}
function excavator(b:Batch){
  b.plate(steel,-6,2,0,44,6,23)
  b.cyl(oxide,-9,6,0,21,4)
  for(const s of [-1,1]){
    b.plate(dark,-5,1,s*9,44,7,5)
    for(let j=-3;j<=3;j++)b.cyl(steel,-5+j*5.95,1,s*11.42,4.84,.62,9,1,Math.PI/2)
    const zz=s*3.9
    b.beam(amber,[-8,6,zz],[-12,37,zz],1.6)
    b.beam(amber,[-22,8,zz],[-12,37,zz],1.14)
    b.beam(dark,[-12,37,zz],[22,16,zz],.27)
    b.beam(dark,[-12,37,zz],[-32,13,zz],.26)
    for(let j=0;j<11;j++){
      const x=-32+j*5,y=10+.092*(x+32)
      b.beam(steel,[x,y,zz],[x+5,y+4.4,zz],.63)
      b.beam(aged,[x+5,y+.46,zz],[x+5,y+4.4,zz],.52)
    }
    b.beam(amber,[-32,14,zz],[23,19,zz],.68)
  }
  b.box(amber,-26,9.87,0,17,8.47,14)
  b.box(dark,-26,10.89,0,17.3,1.7,14.28)
  b.box(cream,-12,36.49,0,5,3,10.77)
  b.beam(dark,[-32,10,0],[23,15,0],1.1,7.93)
  b.box(cream,2,13,7,6,5,4.5)
  b.box(0x25434a,2,13.47,7,6.18,2.06,4.68)
  wheel(b,21,16,0,12.89)
}
function hoist(b:Batch,w:number,h:number,d:number){
  b.box(steel,0,2,0,w,6,d)
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      b.beam(oxide,[s*w*.45,4,k*d*.38],[s*w*.23,h-5,k*d*.16],1.23)
      b.beam(aged,[s*w*.45,4,k*d*.38],[-s*w*.23,h-5,k*d*.16],.65)
    }
    b.ring(amber,0,h,s*3,w*.192,.118)
    b.beam(dark,[-w*.19,h,s*3],[-w*.2,4,s*3],.25)
    for(let i=0;i<5;i++){
      const a=i*Math.PI/5
      b.box(steel,0,h,s*3,w*.38,.64,.56,0,0,a)
    }
  }
  b.box(dark,0,h-6.2,0,w*.86,1.37,13)
  b.box(amber,0,h-5.1,0,w*.86,1.04,12)
  b.cyl(steel,0,h,0,2.1,9,10,1,Math.PI*.5)
}
// Reflector profile is shared among the four listening stations. Local +Y points toward the receiver.
function reflector(b:Batch,w:number,h:number,v:number){
  const bowl=shape('observatory',()=>{
    const path=[]
    for(let j=0;j<=9;j++)path.push(new T.Vector2(j/9*.5,(j/9)**2*.161))
    for(let j=9;j>=0;j--)path.push(new T.Vector2(j/9*.5,(j/9)**2*.161+.013))
    return new T.LatheGeometry(path,32)
  })
  const a=[.83,.61,.72,-.55][v],yaw=[.42,-.78,-1.14,.14][v]
  const turn=new T.Euler(a,yaw,0,'YXZ')
  function pt(dx:number,dy:number,dz:number){
    const p=new T.Vector3(dx,dy,dz).multiplyScalar(w).applyEuler(turn)
    return [p.x,p.y+h,p.z]
  }
  b.cyl(steel,0,2,0,w*.84,7,18,.81)
  b.cyl(cream,0,h*.48,0,w*.34,h*.85,12,.49)
  b.cyl(oxide,0,h*.76,0,w*.3,3.6,12)
  b.cyl(dark,0,h*.87,0,w*.32,4.7,12)
  for(let i=0;i<4;i++){
    const angle=i*TAU/4
    b.beam(aged,[Math.cos(angle)*w*.3,3,Math.sin(angle)*w*.3],[0,h,0],1.12)
  }
  b.add(bowl,0xd3dccc,0,h,0,w,w,w,a,yaw)
  const core=pt(0,.408,0)
  for(let i=0;i<24;i++){
    const t=i*TAU/24,c=Math.cos(t),s=Math.sin(t)
    let prev=pt(0,0,0)
    for(let j=1;j<=4;j++){
      const u=j/4
      const p=pt(c*.5*u,.161*u*u-.005,s*.5*u)
      b.beam(aged,prev,p,.315);prev=p
    }
    b.beam(i%6?steel:oxide,prev,pt(Math.cos(t+TAU/24)*.5,.156,Math.sin(t+TAU/24)*.5),.64)
    if(i%6===0)b.beam(steel,pt(c*.428,.13,s*.428),core,.39)
  }
  b.cyl(oxide,core[0],core[1],core[2],w*.063,4,9,.74,a,yaw)
}
function hulk(b:Batch,w:number,h:number,d:number,v:number){
  // Cut-away cargo freighter, with exposed bulkheads on one end.
  b.plate(oxide,0,2.1,0,w*.924,9.3,d*.81,.14,1.09)
  b.plate(v?0x375d5d:0x733f31,0,7.4,0,w*.937,5,d*.91,.16,1.064)
  b.plate(aged,0,10.15,0,w,1,d,.155,.985)
  b.box(dark,w*.12,10.73,0,w*.4,.78,d*.59)
  for(const s of [-1,1]){
    for(let j=-3;j<=3;j++){
      const x=j*w*.106
      b.box(dark,x,8.3,s*d*.475,2.7,1.56,.86)
      b.box(oxide,x,5,s*d*.438,.71,10,.7)
      b.cyl(cream,x,11.5,s*d*.453,.27,2.1,5)
    }
    b.box(cream,0,12.5,s*d*.453,w*.655,.23,.21)
    b.box(oxide,w*.35,13,s*d*.307,1.7,7,1.7)
  }
  for(let i=0;i<6;i++){
    const x=w*(-.069+i*.066),t=i<4?1:.58
    b.box(oxide,x,11.62,0,.72,2.2,d*.72)
    for(const s of [-1,1])b.beam(oxide,[x,11,s*d*.34],[x,11+t*6.68,s*d*.234],.94)
  }
  b.box(cream,-w*.232,14,0,w*.195,8.3,d*.61)
  b.box(steel,-w*.232,17.4,0,w*.221,2.64,d*.73)
  b.box(aged,-w*.232,19,0,w*.241,.76,d*.77)
  for(const s of [-1,1])for(let i=-2;i<=2;i++)b.box(0x192b32,-w*.232+i*3.11,17.53,s*d*.365,2.6,1.54,.23)
  b.cyl(oxide,-w*.328,h-.24,0,4.15,9,8,.81)
  b.cyl(dark,-w*.328,h+4,0,3.42,1.49,8)
  b.cyl(aged,-w*.21,23,0,.47,12,6)
  b.box(steel,-w*.21,27,0,8,.54,.55)
}
function gantry(b:Batch,w:number,h:number,d:number){
  for(const s of [-1,1]){
    for(const j of [-1,1]){
      const x=w*.424*s
      b.box(steel,x,1,j*d*.34,5,3.68,8)
      b.beam(amber,[x,1,j*d*.36],[x,h,j*d*.136],2.4)
      b.beam(oxide,[x,4,j*d*.31],[x,h*.76,-j*d*.189],.56)
      b.beam(amber,[x,h*.57,j*d*.24],[x*.72,h,j*d*.132],1.32)
    }
    b.box(amber,0,h,s*d*.137,w*1.07,3.83,2.31)
    b.box(dark,0,h+1.98,s*d*.137,w*1.083,.53,2.44)
    b.box(dark,0,1.4,s*d*.412,w,3.98,.58)
  }
  b.box(oxide,0,4.47,0,w*.99,6.52,d*.74)
  b.box(cream,5,h+2,0,10,6,14)
  b.box(steel,5,h+3,0,10.37,2.4,14.6)
  for(const s of [-1,1])b.box(steel,5+s*2,h-9,0,.25,16,.31)
  b.box(amber,5,h-17,0,9.97,2.41,3.42)
}
function greenhouse(b:Batch,w:number,h:number,d:number,v:number){
  const glass=v?0x517f77:0x447a80
  b.box(aged,0,.71,0,w,4.6,d)
  b.box(glass,0,h*.35,0,w,h*.47,d)
  for(const s of [-1,1]){
    const a=s*.443
    b.box(0x6ea6a3,w*s*.25,h*.78,0,w*.555,.59,d,0,0,-a)
    for(let i=-4;i<=4;i++){
      b.box(cream,w*s*.5,4,d*i*.122,.34,8,.46)
      b.box(cream,w*s*.25,h*.806,d*i*.122,w*.57,.46,.45,0,0,-a)
    }
    b.box(marine,w*s*.5,6,0,.61,.62,d)
    b.box(dark,0,3,s*d*.51,7,6,.45)
    b.box(amber,0,6.24,s*d*.51,7.78,.69,.55)
    b.box(glass,0,8.63,s*d*.49,w*.64,2.79,.31)
    b.box(marine,0,11,s*d*.49,w*.27,2.07,.32)
  }
  b.box(cream,0,h,0,1.43,.68,d+.89)
}
function solar(b:Batch,w:number,d:number){
  b.box(dark,0,1,0,w,.74,d)
  for(const x of [-1,0,1])b.box(steel,x*w*.407,2.31,0,1.27,5.49,1.27)
  const tilt=.349
  b.box(cream,0,4.73,0,w,.57,d,tilt)
  for(let i=0;i<8;i++)for(let j=-1;j<=1;j++){
    const z=j*d*.332
    b.box((j+i)%3===0?0x32576c:0x203850,w*(i-3.5)/8,5.12-z*Math.sin(tilt),z*Math.cos(tilt),w*.119,.27,d*.31,tilt)
  }
}
function solarTower(b:Batch,h:number){
  b.cyl(cream,0,h*.4-1,0,18,h*.8+2,12,.265)
  for(let i=0;i<4;i++)b.cyl(i%2?marine:amber,0,5+i*8,0,17.78-i*2.35,2.29,12)
  b.cyl(steel,0,h*.81,0,9,6,12,1.67)
  b.cyl(0xffdb93,0,h*.941,0,14,10,12)
  b.cyl(steel,0,h+2,0,16,1.5,12)
  for(let i=0;i<12;i++){
    const t=i*TAU/12
    b.box(aged,Math.cos(t)*7,h*.943,Math.sin(t)*7,.38,10,.34)
  }
}
export function frontier(b:Batch,p:Prop){
  const {kind,w,h,d,variant:v}=p
  switch(kind){
    case 'excavator':excavator(b);break
    case 'hoist':hoist(b,w,h,d);break
    case 'dish':reflector(b,w,h,v);break
    case 'hulk':hulk(b,w,h,d,v);break
    case 'dock':gantry(b,w,h,d);break
    case 'glass':greenhouse(b,w,h,d,v);break
    case 'solar':solar(b,w,d);break
    case 'heliostat':solarTower(b,h);break
  }
}
