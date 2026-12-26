// Exercise actual seeds and the collision index outside a renderer. Keep browser acceptance separate.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Layout} from '../src/world/layout.ts'
import {Navigation} from '../src/ai/navigation.ts'
import {PORTS,DISTRICTS,HALF,SPAWN} from '../src/config/map.ts'
import {HULLS,VEHICLES,FIELD_MODULES} from '../src/config/vehicles.ts'
import {RUN} from '../src/config/rules.ts'
import {dist2,dist} from '../src/core/math.ts'
import {plan,populate,INTRO_SEED,INITIAL_CONTAINERS,INITIAL_ROBOTS} from '../src/world/sortie.ts'
import {districtAt,surface} from '../src/world/terrain.ts'
import {TRAILS} from '../src/world/trails.ts'

const output=process.env.ARTIFACTS||'artifacts'
const count=Number(process.env.SEEDS||512)
mkdirSync(output,{recursive:true})
const l=new Layout(),nav=new Navigation(l.index)
const radius=Math.max(...HULLS.map(k=>VEHICLES[k].stats.radius))
const cell=2,n=2*HALF/cell+1,walk=new Uint8Array(n*n),seen=new Uint8Array(n*n)
const pt=i=>({x:i%n*cell-HALF,z:Math.floor(i/n)*cell-HALF})
const toId=p=>Math.round((p.x+HALF)/cell)+Math.round((p.z+HALF)/cell)*n
for(let i=0;i<walk.length;i++){
  const p=pt(i)
  walk[i]=Number(!l.index.blocked(p.x,p.z,radius))
}
const queue=new Int32Array(n*n)
queue[0]=toId(SPAWN)
let head=0,end=1
seen[queue[0]]=1
while(head<end){
  const i=queue[head++],at=pt(i)
  for(const j of [i-1,i+1,i-n,i+n]){
    if(!walk[j]||seen[j]||!l.index.clear(at,pt(j),radius))continue
    seen[j]=1;queue[end++]=j
  }
}
function accessible(p,range,clearance){
  const i=toId(p),r=Math.ceil(range/cell)
  for(let h=0;h<=r;h++)for(let a=-h;a<=h;a++)for(let b=-h;b<=h;b++){
    if(h!==0&&Math.abs(a)!==h&&Math.abs(b)!==h)continue
    const j=i+a*n+b
    if(!seen[j])continue
    const at=pt(j)
    if(dist2(at,p)<=range**2&&l.index.clear(at,p,clearance))return true
  }
  return false
}
const routes=[]
for(const target of [...PORTS,...DISTRICTS]){
  assert.ok( accessible(target,4,radius),target.name)
  const path=nav.path(SPAWN,target,radius,150000)
  let prev=SPAWN,len=0
  for(const at of path){
    assert.ok(l.index.clear(prev,at,radius)&&!l.index.blocked(at.x,at.z,radius-.001),target.name+' path')
    len+=dist(at,prev);prev=at
  }
  assert.ok(dist(target,prev)<2,target.name+' last waypoint')
  routes.push({id:target.id,steps:path.length,distance:Math.round(len)})
}
const weather={},ports={},events={},zones={},types={},sleepCounts=[]
let samples=0,undiscovered=0
const issues=[]
function add(obj,k){obj[k]=(obj[k]||0)+1}
const seeds=[INTRO_SEED,0xffffffff,...Array.from({length:count-2},(_,i)=>i)]
for(const seed of seeds){
  const spec=plan(seed),run=populate(l,spec)
  add(weather,spec.weather);add(events,spec.event.key);add(zones,spec.district.id)
  for(const p of spec.ports)add(ports,p.id)
  assert.equal(run.boxes.length,INITIAL_CONTAINERS)
  assert.equal(run.bots.length,INITIAL_ROBOTS)
  const parts=new Set()
  for(const box of run.boxes){
    for(const s of box.bag)if(FIELD_MODULES.some(m=>m.id===s.id))parts.add(s.id)
    if(!box.discovered)undiscovered++
    if(l.index.blocked(box.x,box.z,radius)||surface(box.x,box.z)==='water'||!accessible(box,RUN.interactRadius,.2)){
      issues.push({seed,id:box.id,x:box.x,z:box.z,kind:box.kind,reason:'inaccessible'})
    }
    if(box.kind==='signal'&&districtAt(box)!==spec.district.id)issues.push({seed,id:box.id,reason:'wrong district'})
    samples++
  }
  assert.equal(parts.size,FIELD_MODULES.length)
  let asleep=0
  for(const b of run.bots){
    add(types,b.kind)
    if(b.state==='sleep')asleep++
    if(l.index.blocked(b.x,b.z,radius)||!accessible(b,6,.21))issues.push({seed,id:b.id,x:b.x,z:b.z,kind:b.kind,reason:'isolated robot'})
    samples++
  }
  sleepCounts.push(asleep)
}
const report={seeds:seeds.length,props:l.props.length,grass:l.patches.length,rubble:l.rubble.length,side:HALF*2,
  containers:INITIAL_CONTAINERS,robots:INITIAL_ROBOTS,pointsChecked:samples,undiscovered,cell,radius,
  traversable:walk.reduce((s,i)=>s+i,0),connected:end,trailCount:TRAILS.length,routes,weather,ports,events,zones,types,
  sleepers:{min:Math.min(...sleepCounts),max:Math.max(...sleepCounts),mean:+(sleepCounts.reduce((s,i)=>s+i,0)/seeds.length).toFixed(2)},
  issues:issues.slice(0,12),totalIssues:issues.length,passed:!issues.length}
writeFileSync(join(output,'world-audit.json'),JSON.stringify(report,null,2))
console.log(JSON.stringify(report))
assert.equal(issues.length,0)
