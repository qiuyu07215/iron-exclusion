import * as T from 'three'
import {Batch,shape} from './geometry'
import {Mount,type Rig,clamps,ink,navy,side,edge,grey,hazard,rust,cyan,half,decal,insignia} from './rig'
import {puffTexture} from './textures'

export function carousel(rig:Rig,id?:string){
    const {tw,td,th,light,heavy,utility,cheeks,paint,trim,code}=rig
    const plateText=insignia(code,'#ece7d5')
    const part=new Mount('pulse',id),group=part.piece(0,1.54,-.647),pivot=new T.Group()
    const {tier,accent}=part
    const upper=new Batch(),upperLight=new Batch(),pulse=new Batch(),core=new Batch()
    upper.cyl(ink,0,.1,0,tw*.81,.438,20)
    upper.cyl(grey,0,.215,0,tw*.864,.097,20)
    upper.plate(navy,0,th*.486,.133,tw,th*.521,td,.19,.955)
    upper.plate(paint,0,th*.772,.195,tw*1.022,th*.724,td*.963,.189,.881)
    upper.plate(trim,0,th*1.045,.21,tw*.87,.181,td*.84,.21,.93)
    upper.plate(side,0,th*1.13,.213,tw*.787,.125,td*.75,.16,.952)
    for(const s of clamps){
      const xx=s*tw*.365
      upper.plate(cheeks,xx,th*.736,-td*.234,tw*.306,th*.707,td*.568,.221,.88,.045,s*.063)
      upper.plate(navy,xx,th*.72,-td*.46,tw*.239,.412,.31,.152,.91)
      upperLight.box(cyan,xx,th*.784,-td*.508,tw*.147,.086,.05)
      upper.box(ink,s*tw*.49,th*.686,.268,.12,th*.51,td*.443)
      upper.box(paint,s*tw*.516,th*.727,.242,.04,th*.406,td*.421)
      decal(group,plateText,s*tw*.524,th*.73,.24,tw*.329,s*half)
      upper.box(grey,xx,th*.73,td*.479,.39,.41,.41)
      for(let i=0;i<3;i++)upper.cyl(ink,xx+s*(i-1)*.131,th*.79,td*.547,.107,.27,8,1,half)
      if(heavy)upper.plate(trim,s*tw*.47,th*.78,td*.19,.671,.897,1.48,.12,.968)
    }
    upper.box(ink,0,th*.739,td*.517,tw*.492,th*.58,.36)
    for(let i=-3;i<=3;i++){
      upper.box(grey,i*tw*.056,th*.74,td*.577,.089,.51,.079)
      upperLight.box(cyan,i*tw*.056,th*.751,td*.593,.058,.24,.023)
    }
    upper.cyl(ink,-tw*.157,th*1.199,.34,tw*.322,.193,14)
    upper.cyl(paint,-tw*.157,th*1.302,.34,tw*.3,.164,14,.915)
    upper.box(side,-tw*.157,th*1.41,.372,tw*.146,.092,.117)

    group.add(pivot)
    const length=light?2.33:utility?2.317:heavy?3.69:3.22
    const widthFactor=heavy?1.17:light?.799:1
    pulse.plate(ink,0,.018,-.351,1.15,.824,1.21,.182,.882)
    pulse.plate(cheeks,0,.106,-.547,.948,.756,1.23,.149,.819)
    pulse.cyl(navy,0,.04,-length*.504,.495,length*.812,12,1,half)
    for(let i=0;i<5;i++){
      const z=-length*(.35+i*.094)
      pulse.cyl(i%2?edge:side,0,.04,z,.634,.166,12,1,half)
      core.cyl(accent,0,.04,z-.088,.572,.08,12,1,half)
    }
    for(const s of clamps){
      const xa=s*.343
      pulse.plate(s<0?paint:trim,xa,.077,-length*.675,.188,.299,length*.594,.111,.873)
      pulse.plate(navy,xa,.031,-length*.919,.277,.403,length*.225,.195,.919)
      core.box(accent,xa,.033,-length*1.031,.158,.164,.056)
      pulse.box(rust,xa,.178,-length*.717,.149,.079,.241)
    }
    pulse.ring(navy,0,.049,-length*.797,.387,.298,0,0,0,12)
    core.ring(accent,0,.042,-length*.835,.324,.093,0,0,0,12)
    core.add(shape('orb',()=>new T.OctahedronGeometry(.218)),0x9bffff,0,.04,-length*.898,1,1,1.52,0,.13,.22)
    if(utility){
      for(const s of clamps){
        pulse.beam(hazard,[s*.44,0,-1.51],[s*.87,.22,-length],.197,.346)
        pulse.beam(side,[s*.87,.22,-length],[s*.47,.077,-length-.5],.157,.219)
      }
    }
    if(tier===3){
      for(const s of clamps){
        upper.plate(0x4b6173,s*tw*.448,th*.971,-td*.256,.477,.32,.99,.22,.88,0,s*.32)
        upperLight.box(accent,s*tw*.449,th*1.105,-td*.238,.173,.068,.74,0,s*.32)
      }
      pulse.ring(0x9958a5,0,.043,-length*.802,.61,.087,0,0,0,6)
      core.ring(0xdb97ff,0,.043,-length*.789,.568,.046,0,0,0,6)
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3
        core.add(shape('crystal',()=>new T.OctahedronGeometry(.14)),accent,Math.sin(a)*.552,Math.cos(a)*.552,-length*.814,1,1,2.8)
      }
    }else if(tier){
      for(let i=0;i<(tier===1?2:3);i++){
        const z=-length*(.373+i*.149)
        pulse.ring(tier===1?0x468ca7:0xb96e33,0,.036,z,.414,.202,0,0,0,10)
        core.ring(accent,0,.036,z-.078,.458,.081,0,0,0,10)
      }
      if(tier===2)for(const s of clamps){
        pulse.plate(hazard,s*.441,.181,-length*.644,.131,.241,length*.62,.19,.97)
        upper.plate(0xb96927,s*tw*.364,th*.986,-td*.146,.75,.42,td*.512,.213,.88)
      }
    }
    pivot.scale.set(widthFactor,widthFactor,tier===2?1.12:tier===1?1.061:1)
    pivot.add(pulse.mesh(part.metal),core.mesh(part.lit,false,false))
    const flash=new T.Sprite(new T.SpriteMaterial({map:puffTexture(),color:tier===3?0xce8dff:0x56faff,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
    flash.position.set(0,.043,-length*1.01)
    pivot.add(flash)
    group.add(upper.mesh(part.metal),upperLight.mesh(part.lit,false,false))
    part.pose=(time,_travel,_turn,kick,pitch)=>{
      pivot.rotation.x=pitch
      pivot.position.set(0,th*.685+kick*.026,-td*.331+kick*.44)
      flash.material.opacity=.175+Math.sin(time*3)*.047+kick*.85
      flash.scale.setScalar(1.54+kick*kick*4.2)
    }
    part.pose(0,0,0,0,.012)
    return part.assemble()
}
