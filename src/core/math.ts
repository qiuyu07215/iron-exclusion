export type Point = { x:number; z:number }
export const TAU = Math.PI * 2
export const clamp = (v:number, lo:number, hi:number) => Math.min(hi, Math.max(lo,v))
export const mix = (a:number,b:number,t:number) => a + (b-a)*t
export function smooth(a:number,b:number,n:number) {
  const f = clamp((n-a)/(b-a),0,1)
  return f*f*(3-2*f)
}
export const ease = (speed:number, dt:number) => 1 - Math.exp(-speed*dt)
export function approach(a:number,b:number,d:number) { return a+clamp(b-a,-d,d) }
export function wrapAngle(v:number) { return Math.atan2(Math.sin(v), Math.cos(v)) }
export function turn(a:number,b:number,limit:number) { return wrapAngle(a+clamp(wrapAngle(b-a),-limit,limit)) }
export const sq = (v:number) => v*v
export const dist2 = (a:Point,b:Point) => sq(a.x-b.x)+sq(a.z-b.z)
export const dist = (a:Point,b:Point) => Math.sqrt(dist2(a,b))
export const angleTo = (a:Point,b:Point) => Math.atan2(b.x-a.x,a.z-b.z)
export function offset(a:Point,yaw:number,forward:number,right=0) {
  return { x:a.x+Math.sin(yaw)*forward+Math.cos(yaw)*right, z:a.z-Math.cos(yaw)*forward+Math.sin(yaw)*right }
}
export function segmentRatio(p:Point,a:Point,b:Point) {
  const dx=b.x-a.x, dz=b.z-a.z
  return clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz || 1),0,1)
}
export function lineDistance(p:Point,a:Point,b:Point) {
  const t=segmentRatio(p,a,b)
  return Math.hypot(mix(a.x,b.x,t)-p.x,mix(a.z,b.z,t)-p.z)
}
export function hash(n:number) {
  n = Math.imul(n ^ (n>>>16),0x7feb352d)
  n = Math.imul(n ^ (n>>>15),0x846ca68b)
  return (n ^ (n>>>16))>>>0
}
export function noise(x:number,z:number,s=531) {
  const i=Math.floor(x), j=Math.floor(z)
  const u=smooth(0,1,x-i), v=smooth(0,1,z-j)
  const sample=(a:number,b:number)=>hash(s ^ Math.imul(a,1720413743) ^ Math.imul(b,77411843))/4294967296
  return mix(mix(sample(i,j),sample(i+1,j),u),mix(sample(i,j+1),sample(i+1,j+1),u),v)
}
export class Rng {
  private n:number
  constructor(public readonly seed:number) { this.n = seed>>>0 }
  get state(){return this.n}
  restore(state:number){this.n=state>>>0}
  next() { this.n=(this.n+0x9e3779b9)>>>0; return hash(this.n)/4294967296 }
  int(low:number,high:number) { return low+Math.floor(this.next()*(high-low+1)) }
  range(low:number,high:number) { return mix(low,high,this.next()) }
  pick<T>(list:readonly T[]):T {
    if(!list.length) throw new Error('Cannot choose from an empty array')
    return list[this.int(0,list.length-1)]
  }
  chance(p:number){ return this.next()<p }
  shuffle<T>(list:readonly T[]) {
    const copy=list.slice()
    for(let i=copy.length-1;i>0;i--){const k=this.int(0,i);[copy[i],copy[k]]=[copy[k],copy[i]]}
    return copy
  }
  fork(salt:number) { return new Rng(hash(this.seed ^ salt)) }
}
export function clockText(seconds:number) {
  const s=Math.max(0,Math.ceil(seconds))
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
}
