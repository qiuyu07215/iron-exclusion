import type {Spatial} from '../physics/spatial'
import {clamp, dist2, type Point} from '../core/math'
import {HALF} from '../config/map'

const CELL=4,N=2*HALF/CELL+1,CLEARANCE=2.16

class Heap {
  private ids:number[]=[]
  private scores:number[]=[]
  get length() {return this.ids.length}
  put(id:number,v:number){
    let k=this.ids.length
    while(k){
      const p=(k-1)>>1
      if(this.scores[p]<=v)break
      this.ids[k]=this.ids[p];this.scores[k]=this.scores[p];k=p
    }
    this.ids[k]=id;this.scores[k]=v
  }
  pop(){
    const top=this.ids[0]
    const id=this.ids.pop()!,v=this.scores.pop()!
    if(!this.length)return top
    let i=0
    for(;;){
      let c=i*2+1
      if(c>=this.length)break
      if(c+1<this.length&&this.scores[c+1]<this.scores[c])c++
      if(v<=this.scores[c])break
      this.ids[i]=this.ids[c];this.scores[i]=this.scores[c];i=c
    }
    this.ids[i]=id;this.scores[i]=v
    return top
  }
}

// Local A* is used only when a straight path is blocked. Arrays are reused across searches.
export class Navigation {
  private walkable:Uint8Array
  private prev=new Int32Array(N*N)
  private score=new Float32Array(N*N)
  private visited=new Uint32Array(N*N)
  private closed=new Uint32Array(N*N)
  private stamp=0
  fork(){return new Navigation(this.index.fork(),this.walkable)}
  constructor(readonly index:Spatial,grid?:Uint8Array){
    // The conservative grid stays valid as trees fall. Direct paths use live geometry.
    this.walkable=grid??new Uint8Array(N*N)
    if(grid)return
    for(let id=0;id<N*N;id++){
      const p=this.point(id)
      this.walkable[id]=Number(!index.blocked(p.x,p.z,CLEARANCE))
    }
  }
  private point(id:number){return {x:(id%N)*CELL-HALF,z:Math.floor(id/N)*CELL-HALF}}
  private closest(p:Point,r:number){
    const x=clamp(Math.round((p.x+HALF)/CELL),1,N-2),z=clamp(Math.round((p.z+HALF)/CELL),1,N-2)
    let best=-1,d=1e8
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const id=(z+i)*N+x+j
      if(!this.walkable[id])continue
      const pt=this.point(id),dd=dist2(p,pt)
      if(dd<d&&this.index.clear(p,pt,r)){d=dd;best=id}
    }
    return best
  }
  path(a:Point,b:Point,r:number,maxVisited=1900):Point[]{
    const dest={x:b.x,z:b.z}
    if(this.index.clear(a,b,r)&&!this.index.blocked(b.x,b.z,r))return [dest]
    const start=this.closest(a,r),end=this.closest(b,r)
    if(start<0||end<0)return []
    const target=this.point(end),open=new Heap(),tag=++this.stamp
    this.score[start]=0;this.visited[start]=tag;this.prev[start]=-1
    open.put(start,0)
    let found=-1
    while(open.length&&maxVisited-->0){
      const id=open.pop()
      if(this.closed[id]===tag)continue
      this.closed[id]=tag
      if(id===end){found=id;break}
      for(const dz of [-N,0,N])for(const dx of [-1,0,1]){
        const next=id+dx+dz
        if(!this.walkable[next]||this.closed[next]===tag)continue
        if(dx&&dz&&(!this.walkable[id+dx]||!this.walkable[id+dz]))continue
        const score=this.score[id]+(dx&&dz?1.4142:1)
        if(this.visited[next]===tag&&score>=this.score[next])continue
        const pt=this.point(next)
        if(!this.index.clear(this.point(id),pt,r))continue
        const ax=Math.abs(pt.x-target.x)/CELL,az=Math.abs(pt.z-target.z)/CELL
        this.prev[next]=id;this.score[next]=score;this.visited[next]=tag
        open.put(next,score+Math.max(ax,az)+Math.min(ax,az)*.4142)
      }
    }
    if(found<0)return []
    const points:Point[]=[]
    for(let id=found;id>=0;id=this.prev[id])points.push(this.point(id))
    points.reverse()
    if(!this.index.blocked(dest.x,dest.z,r))points.push(dest)
    const result:Point[]=[]
    let last=a
    for(let i=0;i<points.length;i++){
      if(i+1<points.length&&this.index.clear(last,points[i+1],r))continue
      last=points[i];result.push(last)
    }
    return result
  }
}
