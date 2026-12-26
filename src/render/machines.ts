import * as T from 'three'
import {barrierMaterial} from './shield'
import { BOTS,BRAIN,ROBOTS,type BotKind } from '../config/bots'
import type { Robot } from '../ai/brain'
import { clamp, dist2, type Point } from '../core/math'
import {groundY} from '../world/terrain'
import {Batch,stoneShape} from './geometry'
import {puffTexture,weatheredTexture} from './textures'
const dark=0x212b34,mid=0x43515b,silver=0xc3bbb0,light=0xe4c89c
function mechanical(kind:BotKind,baseMat:T.Material,eyeMat:T.Material){
  const spec=BOTS[kind],c=new T.Color(spec.color).lerp(new T.Color(0x665f51),.38),e=spec.eye
  const b=new Batch(),lit=new Batch()
  const bulk=kind==='warden',crown=kind==='prime',swift=kind==='dart'
  b.plate(dark,0,0,0,1.64,1.17,1.72,.22,.89)
  b.plate(c,0,.38,.06,1.73,.76,1.77,.195,.87)
  b.plate(mid,0,.746,0,1.14,.2,1.12,.14,.92)
  b.plate(dark,0,.121,-.767,1.32,.53,.56,.22,.875)
  lit.box(e,0,.161,-1.047,swift?.87:.65,.154,.047)
  b.plate(mid,0,-.29,-.72,1.21,.269,.55,.168,.87)
  if(kind==='link'){
    b.cyl(mid,0,-.651,0,.96,.44,12,.7)
    lit.cyl(e,0,-.86,0,.63,.174,12,.84)
    b.box(light,0,.305,-1.058,.178,.52,.04)
    b.box(light,0,.305,-1.058,.544,.156,.045)
    for(const s of [-1,1]){
      b.ring(dark,s*1.217,.12,0,.68,.242,Math.PI/2,0,s*.211,16)
      lit.ring(e,s*1.217,.121,0,.54,.09,Math.PI/2,0,s*.211,16)
      b.box(c,s*1.121,.121,0,.64,.25,.31)
    }
  }else if(crown){
    b.add(stoneShape,mid,0,.118,.16,1.7,1.9,1.5)
    b.ring(dark,0,.26,.73,1.34,.115,.22,0,0,16)
    lit.ring(e,0,.26,.715,1.28,.041,.22,0,0,16)
    for(let i=-2;i<=2;i++){
      b.plate(c,i*.334,1.119-Math.abs(i)*.077,-.076,.195,1.12-Math.abs(i)*.17,.32,.16,.71,0,0,-i*.172)
      lit.box(e,i*.388,1.519-Math.abs(i)*.174,-.082,.139,.206,.267)
    }
    for(const s of [-1,1]){
      b.plate(c,s*.99,.07,-.187,.55,1.53,1.48,.174,.841,-.066,0,s*.221)
      lit.box(e,s*.963,.042,-.938,.145,.737,.064,0,0,s*.221)
      b.cyl(dark,s*.523,-.723,0,.57,.92,9,.82)
      lit.cyl(e,s*.523,-1.191,0,.41,.141,8,.742)
    }
  }else if(bulk){
    for(const s of [-1,1]){
      b.plate(c,s*1.068,.124,0,.896,1.612,1.881,.201,.977)
      b.box(silver,s*1.064,.223,-.969,.389,.898,.142)
      lit.box(e,s*1.064,.223,-1.049,.19,.631,.055)
      for(const z of [-.63,.63]){
        b.plate(dark,s*.916,-.775,z,.876,1.102,1.036,.118,.965)
        b.cyl(mid,s*1.325,-.89,z,.819,.185,10,1,0,0,1.571)
        b.cyl(c,s*1.428,-.89,z,.564,.186,10,.88,0,0,1.571)
      }
    }
    b.plate(mid,0,.939,.252,1.322,.48,1.25,.2,.88)
  }else if(swift){
    for(const s of [-1,1]){
      b.plate(c,s*1.039,-.365,-.13,.55,.63,2.54,.121,.9,.19,s*-.053)
      b.plate(dark,s*.869,-.69,.059,.43,.48,1.92,.13,.998,.15)
      b.box(silver,s*1.061,.43,.662,.267,1.321,.528,.56,0,-s*.419)
      lit.box(e,s*1.061,-.174,-1.295,.193,.15,.25,.18)
    }
  }else{
    for(const s of [-1,1]){
      b.plate(c,s*.931,-.08,0,.59,.672,1.492,.21,.83)
      b.cyl(mid,s*.987,-.442,0,.571,.45,8,.89)
      lit.cyl(e,s*.987,-.682,0,.423,.123,8,.921)
      b.cyl(dark,s*.51,.829,.28,.069,.967,6)
      lit.cyl(e,s*.51,1.318,.28,.095,.195,6)
    }
  }
  const root=new T.Group()
  root.add(b.mesh(baseMat),lit.mesh(eyeMat,false,false))
  return root
}
type UnitView={node:T.Group;body:T.Group;shadow:T.Mesh;field:T.Mesh<T.SphereGeometry,T.ShaderMaterial>}
export class Machines{
  readonly root=new T.Group()
  private units:UnitView[]=[]
  constructor(readonly bots:Robot[]) {
    const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.58,map:weatheredTexture()})
    const eye=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
    const parts=new Map(ROBOTS.map(k=>[k,mechanical(k,mat,eye)]))
    const fieldGeo=new T.SphereGeometry(1,23,14)
    const shadeGeo=new T.PlaneGeometry(1,1)
    const shadeMat=new T.MeshBasicMaterial({color:0x090b0d,transparent:true,depthWrite:false,map:puffTexture(),opacity:.84})
    for(const b of bots){
      const node=new T.Group(),spec=BOTS[b.kind],body=parts.get(b.kind)!.clone()
      const scale=b.kind==='warden'?1.23:b.kind==='prime'?1.42:b.kind==='link'?.887:1
      body.scale.setScalar(scale)
      const field=new T.Mesh(fieldGeo,barrierMaterial(spec.eye))
      field.scale.setScalar(spec.radius*1.43)
      const shadow=new T.Mesh(shadeGeo,shadeMat)
      shadow.scale.setScalar(spec.radius*3.05)
      shadow.rotation.x=-Math.PI/2;shadow.position.y=.078
      node.add(body,field,shadow);this.root.add(node)
      this.units.push({node,body,field,shadow})
    }
  }
  update(p:Point,time:number){
    for(let i=0;i<this.bots.length;i++){
      const b=this.bots[i],{node,body,field}=this.units[i]
      const down=b.state==='offline',spec=BOTS[b.kind]
      node.visible=dist2(p,b)<188*188&&(!down||b.age<1.38)
      if(!node.visible)continue
      node.position.set(b.x,groundY(b.x,b.z),b.z)
      const collapse=down?clamp(b.age/1.14,0,1):0
      const startup=b.state==='sleep'?0:b.state==='waking'?clamp(b.age/BRAIN.startup,0,1):1
      const lift=startup*startup*(3-2*startup)
      const hover=(b.kind==='warden'?.018:.164)*lift
      body.position.y=.51+(spec.lift-.51)*lift+Math.sin(time*3.3+i*1.5)*hover-collapse*collapse*(spec.lift+.6)
      body.rotation.set(collapse*1.3+b.impact*.6+(1-lift)*.176,-b.yaw,collapse*.816+hover*.25*Math.cos(time*3.3+i),'YXZ')
      body.scale.y=body.scale.x*(.64+lift*.36)
      body.children[1].visible=!down&&startup>0&&(startup>=1||Math.sin(startup*33)>0)
      field.visible=!down&&b.impact>0
      field.position.y=body.position.y
      field.material.uniforms.strength.value=b.impact>0?b.impact*3.82:.23
      field.material.uniforms.clock.value=time
    }
  }
}
