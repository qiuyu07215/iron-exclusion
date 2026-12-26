import {dist2,type Point} from '../core/math'

// Relief roads connect the outer districts without forcing a return to the grid.
const knots=[
  [[0,365],[88,389],[172,429],[269,409],[353,431],[447,500],[520,500]],
  [[0,365],[-89,367],[-165,421],[-228,415],[-324,462],[-407,489],[-459,500],[-520,500]],
  [[-360,-226],[-354,-270],[-345,-317],[-375,-385],[-465,-397],[-520,-423],[-520,-500]],
  [[220,-226],[220,-326],[271,-386],[330,-407],[369,-460],[472,-500],[520,-500]],
  [[0,500],[46,510],[153,507],[219,537],[245,614],[314,645],[391,632],[421,555],[421,500]],
  [[-520,-500],[-430,-500],[-377,-532],[-309,-590],[-188,-641],[-83,-646],[0,-605],[86,-578],[171,-625],[316,-630],[394,-588],[400,-504]],
  [[-520,284],[-459,269],[-413,218],[-429,141],[-402,60],[-360,12]],
  [[220,284],[277,305],[350,267],[399,192],[462,155],[520,155]],
  [[-220,365],[-165,314],[-97,252],[-99,181],[-66,141],[0,155]]
]
function spline(nodes:number[][]){
  const path:Point[]=[]
  for(let i=1;i<nodes.length;i++){
    const a=nodes[Math.max(0,i-2)],b=nodes[i-1],c=nodes[i],d=nodes[Math.min(nodes.length-1,i+1)]
    const steps=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/2.2)
    for(let j=0;j<steps;j++){
      const t=j/steps
      const f=(k:number)=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(-a[k]+3*b[k]-3*c[k]+d[k])))
      path.push({x:f(0),z:f(1)})
    }
  }
  path.push({x:nodes.at(-1)![0],z:nodes.at(-1)![1]})
  return path
}
export const TRAILS=knots.map(spline)
const buckets=new Map<number,Point[]>(),cell=20
function key(x:number,z:number){return x+z*256}
for(const path of TRAILS)for(const p of path){
  for(let x=Math.floor((p.x-18)/cell);x<=Math.floor((p.x+18)/cell);x++)
    for(let z=Math.floor((p.z-18)/cell);z<=Math.floor((p.z+18)/cell);z++){
      const k=key(x,z),b=buckets.get(k)
      if(b)b.push(p)
      else buckets.set(k,[p])
    }
}
export function trailDist(x:number,z:number){
  const candidates=buckets.get(key(Math.floor(x/cell),Math.floor(z/cell)))
  if(!candidates)return Infinity
  const at={x,z}
  let d=Infinity
  for(const c of candidates)d=Math.min(d,dist2(at,c))
  return Math.sqrt(d)
}
