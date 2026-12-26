import {Batch} from './geometry'
import {Mount,type Rig,clamps,ink,navy,side,edge,grey,hazard,ivory,cyan,half,pack,vent,lampCluster,antenna,hazardLines} from './rig'

export function plating(rig:Rig,id?:string){
  const part=new Mount('shell',id)
  const {h,d,width,light,heavy,sideX,trim,paint}=rig
  const {tier,accent}=part
  for(const s of clamps){
    const panel=part.piece(s*.84,.87,0),x=s*sideX
    const rim=new Batch(),glow=new Batch()
    // Segmented fenders and sloped outriggers.
    const segments=heavy?4:light?3:5
    for(let i=0;i<segments;i++){
      const z=d*((i+.5)/segments-.5),len=d/segments
      const accent=i===0&&light||i===segments-2
      const col=accent?trim:paint
      const pad=s*x*(heavy?.014:.008)
      rim.plate(navy,x,h*.74,z,width*1.36,.31,len*.975,.08,.96)
      rim.plate(col,x+pad,h*.85,z,width*1.306,.39,len*.956,.097,.935)
      rim.plate(heavy?paint:side,x+s*.026,h*.658,z,width*1.32,.238,len*.925,.09,.98)
      if(i===0||i===segments-1){
        rim.box(ink,x+s*.02,h*.97,z,width*.82,.061,len*.41)
        for(let k=-1;k<=1;k++)rim.box(edge,x+s*.02,h*.995,z+k*.137,width*.72,.066,.044)
      }
      for(const sign of clamps){
        rim.box(navy,x+width*s*.662,h*.843,z+sign*len*.268,.047,.096,.082)
        rim.cyl(grey,x+s*width*.39,h*.965,z+sign*len*.27,.064,.064,6)
      }
      if(i===1||i===segments-1)hazardLines(rim,x+s*(width*.67+.023),h*.842,z,5,s)
    }
    rim.plate(paint,x,h*.695,-d*.461,width*1.24,.56,.63,.1,.98,-.36)
    lampCluster(rim,glow,x,h*.726,-d*.498,s)
    rim.box(ink,x,h*.72,d*.485,width*.92,.38,.32)
    glow.box(0xff4626,x,h*.77,d*.511,width*.66,.109,.06)
    rim.box(edge,x,h*.634,d*.505,width*.72,.055,.21)
    if(heavy){
      for(const a of [-1,1])rim.plate(trim,x,h*1.01,d*a*.225,width,.31,1.36,.19,.91)
    }
    if(tier){
      const pieces=tier===2?4:3
      for(let i=0;i<pieces;i++){
        const length=d*.738/pieces
        const z=(i-(pieces-1)*.5)*length
        const xx=x+s*width*.656
        const c=tier===3?0x5a627f:tier===2?0xa26435:0x62767b
        rim.plate(navy,xx,h*.787,z,.544,.782,length*.982,.174,.88)
        rim.plate(c,xx+s*.109,h*.814,z,.56,.738,length*.906,.212,.85,.041,0,s*.154)
        glow.box(accent,xx+s*.4,h*.824,z,.032,.074,length*.71)
        if(tier===2){
          rim.plate(trim,xx,h*1.06,z,.397,.16,length*.73,.178,.93)
          rim.box(hazard,xx+s*.4,h*.704,z+.31,.062,.126,.142)
        }else if(tier===3){
          rim.cyl(ink,xx+s*.382,h*.846,z,.621,.085,6,1,0,0,half)
          glow.ring(0xbe9dff,xx+s*.445,h*.846,z,.236,.148,0,half,0,6)
          glow.cyl(accent,xx+s*.469,h*.846,z,.165,.077,6,1,0,0,half)
        }
      }
    }
    panel.add(rim.mesh(part.metal),glow.mesh(part.lit,false,false))
  }
  return part.assemble()
}

export function cell(rig:Rig,id?:string){
  const {w,d,h,utility}=rig
  const part=new Mount('cell',id),power=new Batch(),glow=new Batch()
  const {tier,accent}=part
  const group=part.piece(0,1.15,1.43)
  for(const s of clamps){
    vent(power,s*w*.174,h*1.015,d*.35,w*.23,1.08,7)
    power.plate(navy,s*w*.181,h*.793,d*.46,.98,.56,.56,.122,.89)
    for(let j=0;j<3;j++)power.box(edge,s*w*.181,h*.73+j*.1,d*.505,.78,.041,.101)
    if(tier)glow.box(accent,s*w*.181,h*.982,d*.48,.68,.064,.15)
  }
  const z=d*.469
  power.box(ink,0,h*.82,z,w*.274,.69,.29)
  for(let i=0;i<5;i++)power.box(grey,0,h*.655+i*.115,z+.151,w*.196,.035,.077)
  glow.box(tier?accent:0xff6d32,0,h*.96,z+.19,w*.139,.046,.026)
  const base=utility?h*1.18:h*1.127
  if(!tier){
    power.plate(0x434e52,0,base-.135,d*.37,1.1,.277,.888,.18,.912)
    for(const s of clamps)power.box(grey,s*.234,base+.016,d*.37,.111,.039,.656)
  }else if(tier===3){
    const wheel=new Batch(),energy=new Batch()
    const rotor=part.piece(0,1.15,1.43)
    const y=base+.185
    power.plate(ink,0,y-.085,z-.173,1.32,.83,.69,.16,.89)
    power.cyl(0x393f43,0,y,z+.11,1.132,.226,16,1,half)
    power.ring(0xf6ce71,0,y,z+.24,.501,.099,0,0,0,28)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      wheel.box(0xcc8332,Math.sin(a)*.26,Math.cos(a)*.26,0,.127,.43,.133,0,0,-a+.363)
      energy.box(accent,Math.sin(a)*.361,Math.cos(a)*.361,.073,.136,.12,.077,0,0,-a)
    }
    wheel.cyl(0x1e353e,0,0,.012,.438,.212,8,1,half)
    energy.cyl(accent,0,0,.131,.235,.067,8,1,half)
    const disc=wheel.mesh(part.metal),lights=energy.mesh(part.lit,false,false)
    for(const m of [disc,lights])m.position.set(0,y,z+.33)
    rotor.add(disc,lights)
    part.pose=(t,travel)=>{disc.rotation.z=lights.rotation.z=t*1.27+travel*.28}
  }else{
    const n=tier===1?3:5
    for(let i=0;i<n;i++){
      const x=(i-(n-1)*.5)*.316
      power.cyl(navy,x,base,d*.402,.305,.824,10,1,half)
      power.cyl(tier===2?0xbd6b33:0x5c8cab,x,base,d*.402,.318,.519,10,1,half)
      glow.cyl(accent,x,base,d*.402+.426,.226,.093,10,1,half)
    }
  }
  group.add(power.mesh(part.metal),glow.mesh(part.lit,false,false))
  return part.assemble()
}

export function cargo(rig:Rig,id?:string){
  const {sideX,h,d,utility,trim}=rig
  const part=new Mount('cargo',id)
  const {tier,accent}=part
  for(const s of clamps){
    const bin=new Batch(),lit=new Batch()
    const panel=part.piece(s*.94,1.15,1.17)
    const x=s*sideX,z=d*.302
    const w=utility?1.001:tier?.991:.796
    const height=tier===2?.98:tier||utility?.708:.312
    const depth=tier||utility?1.74:1.09
    bin.plate(ink,x,h*1.022,z,w+.15,.161,depth+.066,.14,.982)
    pack(bin,x,h*1.028+height*.5,z,w,height,depth,utility?0xb99049:tier===3?0x417b7c:tier===2?0x777e51:tier?0x5c7071:side)
    if(tier){
      bin.box(ink,x,h*1.09+height*.5,z+depth*.53,.57,.29,.168)
      lit.box(accent,x,h*1.09+height*.5,z+depth*.58,.32,.081,.049)
      if(tier===2)pack(bin,x,h*1.069+height,z,w*.87,.285,depth*.817,trim)
      if(tier===3){
        for(const k of [-1,1]){
          bin.box(0xc76332,x+k*.326,h*1.316,z+.14,.224,.34,1.929)
          lit.box(0x7efbe2,x+k*.326,h*1.316,z+1.111,.243,.381,.104)
        }
        bin.box(0xc76332,x,h*1.316,z-.74,.789,.34,.29)
      }
    }
    panel.add(bin.mesh(part.metal))
    if(lit.count)panel.add(lit.mesh(part.lit,false,false))
  }
  if(utility){
    const rack=new Batch()
    pack(rack,0,h*1.285,d*.254,2.25,.99,1.41,trim)
    for(const i of [-1,0,1])rack.box(ink,i*.55,h*1.582,d*.254,.27,.097,1.18)
    part.piece(0,1.37,.37).add(rack.mesh(part.metal))
  }
  return part.assemble()
}

export function sensor(rig:Rig,id?:string){
  const {tw,td,th,light,paint,trim}=rig
  const part=new Mount('scan',id),upper=new Batch(),upperLight=new Batch()
  const {tier,accent}=part,group=part.piece(0,2.92,.164)
  upper.plate(navy,tw*.179,th*1.25,-.17,.79,.416,.82,.21,.88)
  upperLight.box(tier?accent:cyan,tw*.179,th*1.26,-.591,.517,.127,.041)
  upper.box(grey,tw*.179,th*1.481,-.17,.587,.088,.65)
  antenna(upper,-tw*.267,th*1.128,td*.293,light?1.062:1.841,paint)
  antenna(upper,tw*.247,th*1.176,td*.287,1.011,ivory)
  if(light||tier){
    upper.cyl(ink,0,th*1.42,.823,.219,th*.764,8)
    const scanner=new Batch(),shine=new Batch()
    scanner.plate(trim,0,0,0,1.34,.181,.42,.186,.91)
    scanner.box(navy,0,.019,0,.965,.13,.485)
    if(tier===3){
      for(const s of clamps){
        scanner.plate(0x338579,s*.702,.206,0,.801,.11,.462,.168,.81,0,.32,s*.617)
        shine.box(0xa9ffd0,s*1.035,.44,-.058,.22,.121,.383,0,.32,s*.617)
      }
      shine.sphere(0xf7ff92,0,.23,0,.366,.411,.366)
    }else if(tier){
      scanner.cyl(0x325364,0,.211,0,tier===2?1.51:1.07,.354,14,1.12)
      scanner.cyl(trim,0,.44,0,tier===2?1.769:1.26,.241,14,.7)
      shine.cyl(accent,0,.32,0,tier===2?1.61:1.184,.066,14)
      if(tier===2)scanner.ring(hazard,0,.521,0,.686,.057,half)
    }
    const rotor=scanner.mesh(part.metal)
    rotor.position.set(0,th*1.8,.823)
    if(shine.count)rotor.add(shine.mesh(part.lit,false,false))
    group.add(rotor)
    part.pose=t=>{rotor.rotation.y=t*(tier===3?1.81:1.25)}
  }
  group.add(upper.mesh(part.metal),upperLight.mesh(part.lit,false,false))
  return part.assemble()
}
