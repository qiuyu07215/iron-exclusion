import {clamp, dist2, sq, type Point} from '../core/math'
import { HALF } from '../config/map'
export interface Solid extends Point {
  hx:number;hz:number;round:boolean;y:number;h:number;treeId?:number
}
export function intersects(s:Solid,x:number,z:number,r:number) {
  if(s.round)return sq(x-s.x)+sq(z-s.z)<sq(r+s.hx)
  const dx=Math.max(0,Math.abs(x-s.x)-s.hx), dz=Math.max(0,Math.abs(z-s.z)-s.hz)
  return dx*dx+dz*dz<r*r
}
export function penetration(s:Solid,x:number,z:number,r:number) {
  const dx=x-s.x, dz=z-s.z
  const a=s.round?dx:dx-clamp(dx,-s.hx,s.hx),b=s.round?dz:dz-clamp(dz,-s.hz,s.hz)
  const rad=s.round?r+s.hx:r,dd=a*a+b*b
  if(dd>=rad*rad)return null
  if(dd<1e-12){
    if(s.round)return {x:rad,z:0}
    if(s.hx-Math.abs(dx)<s.hz-Math.abs(dz))return {x:(dx<0?-1:1)*(s.hx+r-Math.abs(dx)),z:0}
    return {x:0,z:(dz<0?-1:1)*(s.hz+r-Math.abs(dz))}
  }
  const scale=rad/Math.sqrt(dd)-1
  return {x:a*scale,z:b*scale}
}
// Each object is inserted into all overlapped cells. Query stamps avoid allocations per candidate.
export class Spatial {
  private cells=new Map<number,number[]>()
  readonly solids:Solid[]
  readonly felled=new Set<number>()
  private stamps:number[]=[]
  private stamp=0
  // A sortie shares immutable geometry, never destruction state or query stamps.
  constructor(readonly size=18,private base?:Spatial){
    this.solids=base?.solids??[]
    if(base)this.cells=base.cells
  }
  fork(){return new Spatial(this.size,this)}
  private index(x:number){return Math.floor(x/this.size)}
  add(s:Solid){
    if(this.base)throw new Error('Cannot add geometry to a sortie')
    const id=this.solids.push(s)-1
    this.stamps.push(0)
    for(let a=this.index(s.x-s.hx);a<=this.index(s.x+s.hx);a++)
      for(let b=this.index(s.z-s.hz);b<=this.index(s.z+s.hz);b++){
        const k=a*8192+b
        let bucket=this.cells.get(k)
        if(!bucket){bucket=[];this.cells.set(k,bucket)}
        bucket.push(id)
      }
  }
  query(x:number,z:number,r:number,visitor:(s:Solid)=>boolean|void) {
    const mark=++this.stamp
    for(let a=this.index(x-r);a<=this.index(x+r);a++)
      for(let b=this.index(z-r);b<=this.index(z+r);b++){
        const bucket=this.cells.get(a*8192+b)
        if(!bucket)continue
        for(let i=0;i<bucket.length;i++){
          const id=bucket[i]
          if(this.stamps[id]===mark)continue
          this.stamps[id]=mark
          const s=this.solids[id]
          if(s.treeId!==undefined&&this.felled.has(s.treeId))continue
          if(Math.abs(s.x-x)<=r+s.hx&&Math.abs(s.z-z)<=r+s.hz&&visitor(s))return true
        }
      }
    return false
  }
  blocked(x:number,z:number,r:number){
    return Math.abs(x)>HALF-r || Math.abs(z)>HALF-r || this.query(x,z,r,s=>intersects(s,x,z,r))
  }
  // Substeps and a second separation pass keep diagonal slides stable in corners.
  move(p:Point,dx:number,dz:number,r:number,crush?:(s:Solid)=>void){
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/Math.max(.32,r*.6)))
    const bound=HALF-r
    let hit=false
    for(let k=0;k<steps;k++){
      const x0=p.x,z0=p.z
      p.x+=dx/steps;p.z+=dz/steps
      for(let i=0;i<3;i++){
        let bumped=false
        this.query(p.x,p.z,r,s=>{
          const v=penetration(s,p.x,p.z,r)
          if(v&&crush&&s.treeId!==undefined){
            this.felled.add(s.treeId)
            crush(s)
            return
          }
          if(v){p.x+=v.x;p.z+=v.z;hit=bumped=true}
        })
        if(!bumped)break
      }
      if(Math.abs(p.x)>bound||Math.abs(p.z)>bound)hit=true
      p.x=clamp(p.x,-bound,bound);p.z=clamp(p.z,-bound,bound)
      if(hit&&this.blocked(p.x,p.z,r-.001)){p.x=x0;p.z=z0;break}
    }
    return hit
  }
  clear(a:Point,b:Point,r=.25) {
    const length=Math.sqrt(dist2(a,b))
    const n=Math.ceil(length/Math.max(.7,r*.72))
    for(let i=1;i<n;i++){
      if(this.blocked(a.x+(b.x-a.x)*(i/n),a.z+(b.z-a.z)*(i/n),r))return false
    }
    return true
  }
}
