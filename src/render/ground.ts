import * as T from 'three'
import { BRIDGES, DISTRICTS, HALF, POOLS, ROWS } from '../config/map'
import { TRAILS, trailDist } from '../world/trails'
import { Rng, mix, noise, smooth } from '../core/math'
import type {Layout} from '../world/layout'
import { elevation, riverZ, roadDist, WATER_Y } from '../world/terrain'
import { surfaceCanvas, texture, weatheredTexture } from './textures'
const SIZE=HALF+48

// An albedo atlas contains road paint, repairs, old concrete slabs and low-frequency contact shadows.
function groundAtlas(layout:Layout,compact:boolean){
  const {canvas,g}=surfaceCanvas(compact?2048:4096)
  const r=new Rng(442)
  const scale=canvas.width/(SIZE*2)
  g.scale(scale,scale)
  g.translate(SIZE,SIZE)
  g.fillStyle='#ffffff';g.fillRect(-SIZE,-SIZE,SIZE*2,SIZE*2)
  function dot(x:number,z:number,rx:number,rz:number,fill:string,angle=0) {
    g.fillStyle=fill;g.beginPath();g.ellipse(x,z,rx,rz,angle,0,Math.PI*2);g.fill()
  }
  for(const d of DISTRICTS){
    if(d.id==='wood')continue
    g.fillStyle=d.id==='lab'?'#aab3ac':'#b4aaa0'
    g.fillRect(d.x-80,d.z-72,160,144)
    for(let i=-10;i<10;i++)for(let j=-9;j<9;j++){
      g.fillStyle=r.pick(['#bbb1a0','#a8a59e','#bdb29f','#aaa99e','#afada4'])
      g.fillRect(d.x+i*8,d.z+j*8,7.87,7.87)
    }
  }
  for(let i=0;i<25000;i++){
    dot(r.range(-SIZE,SIZE),r.range(-SIZE,SIZE),r.range(.1,5.5),r.range(.1,3.5),r.pick(['#573a2114','#a08f7222','#1d241d14']),r.range(0,6))
  }
  function lane(x:number,z:number,angle:number){
    g.save();g.translate(x,z);g.rotate(angle)
    g.fillStyle='#a79781';g.fillRect(-8.5,-SIZE,17,SIZE*2)
    g.fillStyle='#656b6a';g.fillRect(-6.5,-SIZE,13,SIZE*2)
    for(let i=0;i<480;i++){
      const px=r.range(-6,5),pz=r.range(-SIZE,SIZE)
      g.fillStyle=r.pick(['#433f3838','#494f4f58','#80756658','#a4947733'])
      g.fillRect(px,pz,r.range(.4,2.6),r.range(1,9))
    }
    for(const sign of [-1,1]){
      g.fillStyle='#d4c9ab';g.fillRect(sign*5.8,-SIZE,.37,SIZE*2)
      for(let s=-SIZE;s<SIZE;s+=9.5){
        g.fillStyle='#d6ae5f'; g.fillRect(sign*.3,s,.25,5.7)
        if(r.chance(.21)){g.fillStyle='#c2b8a5';g.fillRect(sign*5.7,s,.38,1.6)}
      }
    }
    for(let i=0;i<790;i++){
      const edge=r.chance(.48)
      const sx=edge?(r.chance(.5)?1:-1)*r.range(5,7.9):r.range(-5,5),sz=r.range(-SIZE,SIZE)
      dot(sx,sz,r.range(.2,edge?1.8:1.1),r.range(.3,2.7),edge?'#978c78b9':'#272f324d',r.range(-.6,.6))
      if(i%6===0){
        g.strokeStyle='#2c3034a6';g.lineWidth=r.range(.08,.2);g.beginPath();g.moveTo(sx,sz)
        for(let j=1;j<7;j++)g.lineTo(sx+r.range(-.6,.6)+j*.36,sz-j*r.range(.45,.73))
        g.stroke()
      }
    }
    g.restore()
  }
  const tracks=r.fork(10)
  g.lineCap='round';g.lineJoin='round'
  for(const path of TRAILS){
    const line=(offset:number,width:number,color:string)=>{
      g.beginPath()
      for(let i=0;i<path.length;i++){
        const p=path[i],q=path[Math.min(path.length-1,i+1)]
        const a=Math.atan2(q.z-p.z,q.x-p.x)
        g.lineTo(p.x-Math.sin(a)*offset,p.z+Math.cos(a)*offset)
      }
      g.strokeStyle=color;g.lineWidth=width;g.stroke()
    }
    line(0,11.4,'#b9a28060');line(0,9.3,'#b69a7ab9')
    line(1.77,1.17,'#78553375');line(-1.77,1.17,'#7454346e')
    for(const p of path){
      dot(p.x+tracks.range(-5,5),p.z+tracks.range(-4.8,4.8),tracks.range(.2,1.8),tracks.range(.14,.92),'#71603c44')
    }
  }
  for(const z of ROWS)lane(0,z,Math.PI*.5)
  for(const x of BRIDGES)lane(x,0,0)
  for(const x of BRIDGES)for(const z of ROWS){
    g.fillStyle='#656b6a';g.fillRect(x-7,z-7,14,14)
    for(let i=0;i<9;i++){
      g.fillStyle=i%4===0?'#a79e88':'#c7c0aa'
      g.fillRect(x-5+i*1.2,z-9,.52,1.65)
    }
    g.fillStyle='#d2af65';g.fillRect(x-5,z+8,10,.38)
  }
  for(const x of BRIDGES){
    const z=riverZ(x)
    for(let k=-22;k<=23;k+=3){
      g.fillStyle='#393f42';g.fillRect(x-6.5,z+k,13,.14)
    }
  }
  for(let i=0;i<6000;i++){
    const x=r.range(-SIZE,SIZE),z=r.range(-SIZE,SIZE)
    dot(x,z,r.range(.1,3),r.range(.1,1.5),r.pick(['#43424431','#e2dbb732','#20212021']),r.range(0,6))
  }
  const shade=g.createRadialGradient(0,0,0,0,0,1)
  shade.addColorStop(0,'rgba(19,20,27,.74)');shade.addColorStop(.62,'rgba(28,25,30,.37)');shade.addColorStop(1,'rgba(46,38,23,0)')
  for(const p of layout.props){
    const tree=p.kind==='pine'||p.kind==='birch'
    const u=tree?p.w*.87:p.w*.85+1,v=tree?p.w*.87:p.d*.85+1
    g.save();g.translate(p.x,p.z);g.scale(u,v);g.fillStyle=shade;g.fillRect(-1,-1,2,2);g.restore()
  }
  const tex=texture(canvas)
  tex.anisotropy=8
  return tex
}
export function detailMaterial(map:T.Texture,grain:T.Texture){
  const mat=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.93,metalness:.04})
  mat.userData.grain=grain
  mat.addEventListener('dispose',()=>grain.dispose())
  mat.onBeforeCompile=shader=>{
    shader.uniforms.grit={value:grain}
    shader.fragmentShader='uniform sampler2D grit;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 grit1=texture2D(grit,vMapUv*241.0).rgb;
      vec3 grit2=texture2D(grit,vMapUv*49.0).rgb;
      diffuseColor.rgb*=mix(vec3(1.13),grit1*grit2*1.24,0.83);
    `)
  }
  return mat
}
export function makeGround(layout:Layout,compact=false) {
  // A one-sample halo gives adjacent tiles identical normals at their shared boundaries.
  const pitch=SIZE+3,heights=new Float32Array(pitch*pitch)
  for(let row=0;row<pitch;row++)for(let col=0;col<pitch;col++){
    heights[row*pitch+col]=elevation((col-1)*2-SIZE,(row-1)*2-SIZE)
  }
  const tiles:T.Mesh[]=[],material=detailMaterial(groundAtlas(layout,compact),weatheredTexture(1.32))
  const normal=new T.Vector3()
  const earth=new T.Color('#d3c2a3'),grass=new T.Color('#7d8759'),moss=new T.Color('#777442'),rock=new T.Color('#918579')
  const col=new T.Color(),white=new T.Color('#eeeeea'),dry=new T.Color('#b0a084'),concrete=new T.Color('#a39f93')
  const count=12,side=SIZE/count
  for(let row=0;row<count;row++)for(let column=0;column<count;column++){
    const geo=new T.PlaneGeometry(side*2,side*2,side,side)
    const {position,uv,normal:normals}=geo.attributes
    const colors=new Float32Array(position.count*3)
    for(let i=0;i<position.count;i++){
      const u=column*side+i%(side+1),v=row*side+Math.floor(i/(side+1))
      const idx=(v+1)*pitch+u+1,y=heights[idx],x=2*u-SIZE,z=2*v-SIZE
      position.setXYZ(i,x,y,z)
      uv.setXY(i,u/SIZE,1-v/SIZE)
      normal.set(heights[idx-1]-heights[idx+1],4,heights[idx-pitch]-heights[idx+pitch]).normalize()
      normals.setXYZ(i,normal.x,normal.y,normal.z)
      const n=noise(x*.034,z*.033)+noise(x*.077,z*.08)*.4
      const road=roadDist(x,z)
      let natural=smooth(8,19,road)*smooth(3,8,trailDist(x,z))
      let paved=1-smooth(5.7,9.2,road)
      for(const d of DISTRICTS)if(d.id!=='wood'&&Math.abs(x-d.x)<104&&Math.abs(z-d.z)<104){
        natural=Math.min(natural,smooth(62,101,Math.hypot(x-d.x,z-d.z)))
        const margin=Math.min(80-Math.abs(x-d.x),72-Math.abs(z-d.z))
        paved=Math.max(paved,smooth(-.45,3,margin))
      }
      if(z>250&&z<359)natural=Math.min(natural,smooth(25,71,Math.abs(x)))
      col.copy(grass).lerp(moss,n*.56).lerp(earth,smooth(.73,1.19,n)).lerp(rock,smooth(2,12,8-y)*.14)
      if(x< -320&&z< -310)col.lerp(rock,smooth(0,119,Math.min(-320-x,-310-z))*.84)
      col.lerp(dry,1-natural)
      // Blend the service pad in vertex colors so its edge cannot expose the white atlas.
      if(z>273&&z<326)col.lerp(concrete,smooth(-1,3,Math.min(59-Math.abs(x),z-274,325-z)))
      col.lerp(white,paved)
      // Darken only the southern apron and verges, fading out at the lane and grass.
      const southMargin=Math.min(72-Math.abs(x),z-250,415-z)
      if(southMargin>0){
        const apron=smooth(0,18,southMargin)*smooth(5,8,road)*(1-natural)
        col.multiplyScalar(1-.38*apron)
      }
      if(y< -1.2&&road>8)col.lerp(rock,smooth(-1.2,-3.9,y))
      col.multiplyScalar(mix(.69,1.07,noise(x*.22,z*.22))*(.87+n*.2))
      col.toArray(colors,i*3)
    }
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    geo.computeBoundingSphere()
    const mesh=new T.Mesh(geo,material)
    mesh.receiveShadow=true
    tiles.push(mesh)
  }
  return tiles
}
export function river(){
  const geo=new T.PlaneGeometry(SIZE*2,76,150,8).rotateX(-Math.PI/2)
  for(let i=0;i<geo.attributes.position.count;i++){
    const p=geo.attributes.position
    p.setZ(i,p.getZ(i)+riverZ(p.getX(i)))
  }
  const water=new T.Mesh(geo,new T.MeshStandardMaterial({
    color:0x437980,roughness:.27,metalness:.12,transparent:true,opacity:.91,depthWrite:false,
    emissive:0x174d59,emissiveIntensity:.28
  }))
  water.position.y=WATER_Y
  water.receiveShadow=true
  const phase={value:0}
  water.material.onBeforeCompile=shader=>{
    shader.uniforms.phase=phase
    shader.vertexShader='uniform float phase;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.y+=0.085*sin(position.x*0.6+position.z*0.53+phase)+0.048*sin(position.z*1.72-phase*1.5);
    `)
    shader.fragmentShader='uniform float phase;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 p=vViewPosition;
      normal=normalize(normal+vec3(0.03*sin(p.z*3.3+phase),0.04*cos(p.x*1.1-p.z*2.0+phase),0.0));
    `)
  }
  const group=new T.Group()
  group.add(water)
  for(const p of POOLS){
    const g=new T.RingGeometry(.001,1.139,52,9)
    g.rotateX(-Math.PI/2).scale(p.rx,1,p.rz).translate(p.x,0,p.z)
    const lake=new T.Mesh(g,water.material)
    lake.position.y=p.level;lake.receiveShadow=true
    group.add(lake)
  }
  return {water:group,phase}
}
