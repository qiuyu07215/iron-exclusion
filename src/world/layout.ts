import { Rng, dist2, type Point } from '../core/math'
import { BRIDGES, DISTRICTS, ENTRY, HALF, PORTS, SPAWN, WORLD_SEED } from '../config/map'
import { Spatial, type Solid } from '../physics/spatial'
import { columnDist, elevation, riverZ, roadDist, shore, surface } from './terrain'
import { trailDist } from './trails'

export type PropKind='mill'|'depot'|'tower'|'stack'|'silo'|'cooler'|'flat'|'lab'|'dome'|'radar'|'crane'|'house'|'container'|'pylon'|'wall'|'wreck'|'pine'|'birch'|'rock'|'rail'|'lamp'|'gate'|'arch'|'board'|'station'|'excavator'|'hoist'|'dish'|'hulk'|'dock'|'glass'|'solar'|'heliostat'
export interface Prop extends Solid {kind:PropKind; w:number;d:number;variant:number}
export interface Scatter extends Point {treeId?:number;y:number; size:number; angle:number; tone:number}

export class Layout {
  readonly index=new Spatial()
  readonly props:Prop[]=[]
  readonly patches:Scatter[]=[]
  readonly rubble:Scatter[]=[]
  readonly rng=new Rng(WORLD_SEED)
  constructor(){
    this.buildDistricts()
    this.frontier()
    this.roads()
    this.wilderness()
  }
  private add(kind:PropKind,x:number,z:number,w:number,d:number,h:number,variant=this.rng.int(0,7)){
    const round=['pine','birch','rock','cooler','silo','dome','stack','lamp','pylon','radar','dish','heliostat'].includes(kind)
    const base=kind==='pine'||kind==='birch'?.12:kind==='rock'?.41:kind==='cooler'?.46:.5
    const prop:Prop={kind,x,z,w,d,h,hx:w*base,hz:d*base,y:elevation(x,z),variant,round}
    if(kind==='pine'||kind==='birch')prop.treeId=this.props.length
    this.props.push(prop)
    this.index.add(prop)
  }
  private buildDistricts(){
    const put=this.add.bind(this)
    // Foundry. Keep the two main roads, loading courts and north bridge clear.
    put('mill',-42,-22,47,34,17,1)
    put('mill',45,49,50,30,12,2)
    put('depot',-48,47,37,25,11,1)
    put('tower',31,-27,21,21,36)
    for(let i=0;i<3;i++){
      put('stack',-29-i*17,-50,6.6,6.6,52-i*6,i)
      put('silo',64,-12-i*16,12,12,18+i*4)
      put('container',-70+i*17,73,12,4.5,4,2+i)
    }
    put('crane',-86,41,7,7,26,1)
    put('crane',78,75,8,8,32,0)
    put('wall',-17,-23,2,37,3.4)
    put('wall',50,25,33,1.2,3)
    // Western terminal, parallel rows of containers with gaps for vehicles.
    for(const x of [-274,-165])for(const z of [105,208])put('depot',x,z,51,35,this.rng.int(9,15))
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const x=-220+[-68,-32,28,68][i], z=155+[-25,-15,15,25][j]
      put('container',x,z,13.6,4,4*((i+j)%3===0?2:1),i+j)
    }
    put('crane',-243,96,7,7,33)
    put('crane',-197,219,7,7,28,1)
    put('tower',-320,123,13,12,18)
    // Energy farm.
    put('cooler',168,102,51,51,56)
    put('cooler',268,101,56,56,69)
    put('mill',263,200,56,39,16)
    put('depot',166,221,39,25,9)
    for(let i=0;i<4;i++)put('silo',152+i*16,181,12,12,17)
    for(const x of [119,315])for(const z of [100,196,265])put('pylon',x,z,6,6,32)
    put('stack',305,227,7,7,51,2)
    // Relay village in the conifer belt.
    put('radar',-259,-259,14,14,33)
    put('house',-249,-188,26,20,8)
    put('depot',-181,-270,36,21,10)
    put('house',-175,-191,22,19,7)
    put('tower',-308,-200,13,14,27)
    put('container',-195,-172,12,4,4)
    // Research campus.
    put('dome',272,-278,54,54,34)
    put('lab',163,-271,61,42,17)
    put('lab',264,-174,46,29,24)
    put('lab',161,-169,43,31,13)
    put('radar',304,-167,12,12,31)
    for(const x of [173,263]){
      put('wall',x,-312,59,1.4,4)
      put('wall',x,-138,60,1.4,4)
    }
    for(const z of [-270,-181]){
      put('wall',320,z,1.6,45,4)
      put('wall',119,z,1.6,44,4)
    }
    // Residential blocks arranged around two streets.
    for(const x of [-70,-32,32,70]){
      for(const z of [-294,-252,-196,-155]){
        const low=this.rng.chance(.4)
        put(low?'house':'flat',x,z,low?22:27,low?17:24,low?8:this.rng.pick([15,20,25,30]))
      }
    }
    put('radar',-105,-275,11,11,37)
    // Entry overlook and the old service road.
    put('depot',-46,307,41,19,9,1)
    put('container',26,307,13,4.5,4,0)
    put('container',43,307,13,4.5,8,2)
    put('container',43,316,13,4.5,4,1)
    put('tower',-42,348,16,15,19)
    put('crane',58,300,7.6,7.6,29,1)
    put('wreck',16,343,7,4.5,2.3)
    put('wall',-13,317,1.4,15,2.3)
    put('wall',14,293,1.5,9,2)
    put('board',-13,297,7,1.4,6,1)
    put('board',16,249,8,1.6,6,2)
    put('board',-19,174,10,1.4,7,3)
    put('stack',-72,233,6,6,42,1)
    put('mill',-61,213,54,27,15,3)
    for(const z of [258,193,95,-117,-338])for(const sign of [-1,1]){
      put('arch',sign*12,z,4,6,sign===1?15:15,sign===1?1:0)
    }
    for(const port of PORTS){
      const cross=Math.abs(port.x)<10
      const offset=port.id==='south'?-38:0
      this.add('station',port.x+(cross?offset:Math.sign(port.x)*28),port.z+(cross?Math.sign(port.z)*28:0),cross?39:9,cross?9:39,13,PORTS.indexOf(port))
      for(const sign of [-1,1]){
        for(let j=0;j<3;j++){
          const shift=sign*(27+j*15)
          if(offset&&sign===1)continue
          const edge=cross?port.z+Math.sign(port.z)*20:port.x+Math.sign(port.x)*20
          this.add('wall',cross?shift+offset:edge,cross?edge:port.z+shift,cross?15:2,cross?2:15,4.1,j)
        }
      }
      for(const side of [-1,1])put('gate',port.x+(cross?side*16:0),port.z+(cross?0:side*16),3,3,13,side+1)
    }
  }
  private frontier(){
    const put=this.add.bind(this)
    // Terraced extraction basin. The wheel and hoists sit on opposing benches.
    put('excavator',-573,-550,71,26,39)
    put('hoist',-471,-554,30,26,42)
    put('hoist',-434,-554,23,22,32)
    put('mill',-588,-450,46,32,13)
    put('depot',-456,-434,42,27,12)
    put('tower',-493,-462,16,16,22)
    for(let i=0;i<4;i++){
      put('silo',-544-i*18,-586,13,13,19+i*2)
      put('container',-486+i*19,-478,13.4,4.2,i===1?8:4)
    }
    // Plateau observatory. Dishes use differently tilted bowls and tripod feed horns.
    for(const [x,z,w,h,v] of [[462,-564,46,34,0],[575,-560,59,39,1],[610,-442,35,26,2],[447,-452,38,27,3]]){
      put('dish',x,z,w,h===39?50:w,h,v)
    }
    put('lab',566,-448,38,39,14)
    put('tower',493,-425,13,14,26)
    put('dome',486,-472,21,21,14)
    put('radar',549,-594,11,11,55)
    for(const x of [453,579])put('wall',x,-603,71,1.3,3.7)
    // Salvage dock. The ribbed keel leaves a wide lane alongside the travelling cranes.
    put('hulk',-584,548,94,30,21,1)
    put('hulk',-460,443,72,25,17,0)
    put('dock',-453,563,56,34,34)
    put('depot',-585,445,52,30,14)
    put('crane',-613,521,8,8,35,0)
    put('crane',-565,580,8,8,39,1)
    put('crane',-545,462,9,9,28,0)
    put('tower',-435,476,14,15,21)
    for(let i=0;i<4;i++){
      put('container',-487+i*20,521,13.6,4.2,i%2?4:8)
      put('container',-613+i*20,476,13.6,4.2,i===1?8:4)
    }
    // Sun orchard. A ribbon of solar collectors opens into the greenhouse courtyard.
    put('heliostat',467,445,19,19,56)
    for(const x of [451,488])for(const z of [539,589])put('glass',x,z,24,37,13,x%2)
    for(const x of [559,599])for(const z of [428,450,472,533,555])put('solar',x,z,29,12,7)
    put('lab',576,598,50,25,12)
    put('house',454,478,29,16,7)
    for(let i=0;i<3;i++)put('silo',491,417+i*21,12,12,15+i*3)
    // Small way stations break up the long outer loops.
    for(const [x,z] of [[-520,12],[520,155],[0,-500],[0,500],[-520,-226],[520,-226],[-520,284],[520,365],[-220,500],[220,-500]]){
      put('house',x-32,z-29,24,18,8)
      put('container',x+32,z-23,14,4,4)
      put('wreck',x-27,z+25,6.7,4,2.5)
      put('pylon',x+36,z+37,6,6,this.rng.int(23,37))
    }
  }
  private roads(){
    for(const x of BRIDGES){
      const z=riverZ(x)
      for(const sign of [-1,1])this.add('rail',x+sign*7.5,z,.8,48,1.38)
      for(let n=-HALF+33;n<=HALF-32;n+=47){
        const px=x+9.5*(n%3===0?1:-1)
        if(this.nearSpawn({x:px,z:n})||this.index.blocked(px,n,3)||Math.abs(n-z)<28||roadDist(px,n)<8||trailDist(px,n)<8)continue
        this.add('lamp',px,n,.65,.65,8.25,px>x?1:0)
      }
    }
    for(let n=0;n<358;n++){
      const x=this.rng.range(24-HALF,HALF-24),z=this.rng.range(24-HALF,HALF-24)
      if(this.index.blocked(x,z,10)||roadDist(x,z)<12||trailDist(x,z)<13||shore(x,z)||Math.abs(z-riverZ(x))<35)continue
      if(this.nearSpawn({x,z}))continue
      const kind=this.rng.pick(['container','wreck','wall','wreck'] as const)
      if(kind==='container')this.add(kind,x,z,13.4,4.2,4.2)
      if(kind==='wreck')this.add(kind,x,z,6.2,4.2,2.65)
      if(kind==='wall')this.add(kind,x,z,14,1.25,2.4)
    }
  }
  private nearSpawn(p:Point) {
    return dist2(p,SPAWN)<25*25||dist2(p,ENTRY)<25*25||PORTS.some(port=>dist2(p,port)<24*24)
  }
  private wilderness(){
    const r=this.rng
    for(let i=0;i<17200;i++){
      const x=r.range(-HALF-10,HALF+10),z=r.range(-HALF-10,HALF+10)
      const p={x,z}, road=roadDist(x,z)
      const wooded=dist2(p,DISTRICTS[3])<138*138
      if(road<9.5||trailDist(x,z)<8.2||(shore(x,z)?.d??2)<1.1||this.nearSpawn(p)||this.index.blocked(x,z,3)||Math.abs(z-riverZ(x))<14)continue
      if(surface(x,z)!=='grass' && !r.chance(.085))continue
      if(!wooded&&r.chance(.36))continue
      if(r.chance(wooded?.1:.25)){
        const s=r.range(.95,6.7)
        if(road>9+s*.48&&!this.index.blocked(x,z,s*.55))this.add('rock',x,z,s,s,s*r.range(.38,.89))
      } else {
        const h=r.range(4.7,wooded?17:12.4)
        const kind=wooded||r.chance(.68)?'pine':'birch'
        const w=h*(kind==='pine'?.44:.52)
        this.add(kind,x,z,w,w,h)
      }
    }
    for(let i=0;i<42200;i++){
      const x=r.range(-HALF,HALF),z=r.range(-HALF,HALF),y=elevation(x,z)
      if(y<-3.4||columnDist(x)<5.2||trailDist(x,z)<3.3||this.index.blocked(x,z,.2))continue
      const kind=surface(x,z)
      if(kind==='water')continue
      const grass=kind==='grass'||(kind==='earth'&&r.chance(.44))
      if(!grass&&r.chance(.45))continue
      const size=grass?r.range(.48,1.68):r.range(.1,.54)
      const v={x,z,y,angle:r.range(0,6.28),tone:r.next(),size}
      if(grass)this.patches.push(v)
      else this.rubble.push(v)
    }
  }
}
