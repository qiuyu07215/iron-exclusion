import * as T from 'three'
import { TAU } from '../core/math'

export type Tint=string|number|T.Color
const normals=new T.Matrix3(), matrix=new T.Matrix4(),rotation=new T.Quaternion()
const tmp=new T.Vector3(), scale=new T.Vector3(), euler=new T.Euler()
const geometries=new Map<string,T.BufferGeometry>()
const palette=new Map<string|number,T.Color>()
export function tint(v:Tint) {
  if(v instanceof T.Color)return v
  if(!palette.has(v))palette.set(v,new T.Color(v))
  return palette.get(v)!
}
export function shape(key:string,create:()=>T.BufferGeometry) {
  if(!geometries.has(key))geometries.set(key,create())
  return geometries.get(key)!
}
export const boxShape=shape('cube',()=>new T.BoxGeometry())
export const stoneShape=shape('stone',()=>new T.DodecahedronGeometry(.5,0))
export function cylinderShape(n=12,top=1) {
  return shape('c'+n+'/'+top,()=>new T.CylinderGeometry(.5*top,.5,1,n))
}
export function ringShape(tube:number,segments:number) {
  return shape('r'+tube+'/'+segments,()=>new T.TorusGeometry(1,tube,6,segments))
}

// Profiled plates are built from clipped octagons with a bevel on the upper edge.
function plateShape(cut:number,taper:number) {
  return shape('plate'+cut+'/'+taper,()=>{
    const positions:number[]=[]
    const level=(y:number,s:number)=>[[.5-cut,-.5],[.5,-.5+cut],[.5,.5-cut],[.5-cut,.5],[-.5+cut,.5],[-.5,.5-cut],[-.5,-.5+cut],[-.5+cut,-.5]].map(([x,z])=>[x*s,y,z*s])
    const layers=[level(-.5,1),level(.31,taper),level(.5,taper*.963)]
    for(let i=0;i<8;i++){
      const j=(i+1)%8
      positions.push(0,-.5,0,...layers[0][i],...layers[0][j],0,.5,0,...layers[2][j],...layers[2][i])
      for(let k=0;k<2;k++){
        const a=layers[k],b=layers[k+1]
        positions.push(...a[i],...b[i],...a[j],...b[i],...b[j],...a[j])
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.computeVertexNormals()
    return g
  })
}

// Merge non-interactive details by material and region, retaining normals and local planar UVs.
export class Batch {
  private positions:number[]=[]
  private colors:number[]=[]
  private ns:number[]=[]
  private uvs:number[]=[]
  private indices:number[]=[]
  ox=0;oy=0;oz=0
  origin(x=0,y=0,z=0){this.ox=x;this.oy=y;this.oz=z;return this}
  get count(){return this.indices.length/3}
  add(g:T.BufferGeometry,color:Tint,x:number,y:number,z:number,w=1,h=1,d=1,rx=0,ry=0,rz=0) {
    const pos=g.getAttribute('position'),ns=g.getAttribute('normal'),idx=g.getIndex()
    const c=tint(color)
    const offset=this.positions.length/3
    matrix.compose(tmp.set(this.ox+x,this.oy+y,this.oz+z),rotation.setFromEuler(euler.set(rx,ry,rz,'YXZ')),scale.set(w,h,d))
    normals.getNormalMatrix(matrix)
    for(let i=0;i<pos.count;i++){
      tmp.fromBufferAttribute(pos,i).applyMatrix4(matrix)
      const px=tmp.x,py=tmp.y,pz=tmp.z
      this.positions.push(px,py,pz)
      tmp.fromBufferAttribute(ns,i).applyNormalMatrix(normals)
      this.ns.push(tmp.x,tmp.y,tmp.z)
      const u=Math.abs(tmp.x)>.7?pz:px,v=Math.abs(tmp.y)>.7?pz:py
      this.uvs.push(u*.23,v*.23)
      const light=tmp.y>.65?1:pos.getY(i)<-.39?.82:.96
      this.colors.push(c.r*light,c.g*light,c.b*light)
    }
    if(idx)for(let i=0;i<idx.count;i++)this.indices.push(idx.getX(i)+offset)
    else for(let i=0;i<pos.count;i++)this.indices.push(offset+i)
    return this
  }
  box(c:Tint,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0) {
    return this.add(boxShape,c,x,y,z,w,h,d,rx,ry,rz)
  }
  plate(c:Tint,x:number,y:number,z:number,w:number,h:number,d:number,cut=.13,taper=.92,rx=0,ry=0,rz=0) {
    return this.add(plateShape(cut,taper),c,x,y,z,w,h,d,rx,ry,rz)
  }
  cyl(c:Tint,x:number,y:number,z:number,diam:number,h:number,n=12,top=1,rx=0,ry=0,rz=0) {
    return this.add(cylinderShape(n,top),c,x,y,z,diam,h,diam,rx,ry,rz)
  }
  ring(c:Tint,x:number,y:number,z:number,r:number,tube:number,rx=0,ry=0,rz=0,n=36) {
    return this.add(ringShape(tube,n),c,x,y,z,r,r,r,rx,ry,rz)
  }
  sphere(c:Tint,x:number,y:number,z:number,w:number,h:number,d:number) {
    return this.add(shape('sphere',()=>new T.SphereGeometry(.5,16,10)),c,x,y,z,w,h,d)
  }
  beam(c:Tint,a:number[],b:number[],width:number,depth=width) {
    const v=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const len=v.length()
    if(len<.000001)return this
    const e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()),'YXZ')
    return this.box(c,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,width,len,depth,e.x,e.y,e.z)
  }
  geometry() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.ns,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uvs,2))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    return g
  }
  mesh<M extends T.Material>(mat:M,cast=true,receive=true) {
    const obj=new T.Mesh(this.geometry(),mat)
    obj.castShadow=cast; obj.receiveShadow=receive
    return obj
  }
}

export function instances(geometry:T.BufferGeometry,mat:T.Material,points:{x:number;y:number;z:number;angle:number;size:number;tone:number}[],shadow=false) {
  const inst=new T.InstancedMesh(geometry,mat,points.length)
  const shade=new T.Color()
  for(let i=0;i<points.length;i++){
    const p=points[i]
    matrix.compose(tmp.set(p.x,p.y,p.z),rotation.setFromAxisAngle(T.Object3D.DEFAULT_UP,p.angle),scale.setScalar(p.size))
    inst.setMatrixAt(i,matrix)
    const k=.64+p.tone*.62
    inst.setColorAt(i,shade.setRGB(k*1.04,k,k*.92))
  }
  inst.castShadow=shadow
  inst.receiveShadow=true
  inst.computeBoundingSphere()
  return inst
}
export function wheelCircle(batch:Batch,c:Tint,x:number,y:number,z:number,r:number,spokes:number,rx=0) {
  for(let i=0;i<spokes;i++){
    const a=i/spokes*TAU
    batch.box(c,x,y+Math.sin(a)*r,z+Math.cos(a)*r,.05,.05,.065,rx-a)
  }
}
