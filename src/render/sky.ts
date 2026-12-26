import * as T from 'three'
import { Rng, TAU, noise } from '../core/math'
import type { Weather } from '../config/map'
import { surfaceCanvas, texture } from './textures'

interface LightStyle {
  top:string; horizon:string; haze:string; cloud:string; sun:string; ground:string
  power:number; ambient:number; fog:number; alt:number; clouds:number; sky:number
}
export const STYLES:Record<Weather|'hero'|'hangar',LightStyle>={
  clear:{top:'#346d96',horizon:'#fad59e',haze:'#c8b69b',cloud:'#fff2d9',sun:'#ffe1ac',ground:'#baa188',power:2.48,ambient:1.68,fog:.0045,alt:.48,clouds:.51,sky:1.05},
  dust:{top:'#676263',horizon:'#ffa865',haze:'#ca8957',cloud:'#f1b47d',sun:'#ffbd76',ground:'#c88150',power:2.35,ambient:1.62,fog:.0084,alt:.28,clouds:.64,sky:1.02},
  rain:{top:'#213642',horizon:'#87a3ab',haze:'#778e96',cloud:'#94a2ac',sun:'#bed9ee',ground:'#536476',power:1.15,ambient:1.95,fog:.007,alt:.58,clouds:.79,sky:.95},
  mist:{top:'#627e91',horizon:'#ded7c6',haze:'#bec4bd',cloud:'#e4e6e7',sun:'#ffe6bd',ground:'#959185',power:1.38,ambient:1.92,fog:.0112,alt:.3,clouds:.68,sky:1.1},
  night:{top:'#081124',horizon:'#3e6177',haze:'#254053',cloud:'#384656',sun:'#94caff',ground:'#4b6075',power:1.22,ambient:1.01,fog:.0062,alt:.54,clouds:.4,sky:.7},
  hero:{top:'#426782',horizon:'#ffd49b',haze:'#c6ab91',cloud:'#ffe4bd',sun:'#ffc485',ground:'#b4947e',power:3.4,ambient:1.59,fog:.0059,alt:.26,clouds:.6,sky:1.16},
  hangar:{top:'#395472',horizon:'#9bb9c6',haze:'#5e7281',cloud:'#cbdae4',sun:'#ffdcac',ground:'#967b63',power:2.2,ambient:1.72,fog:.0107,alt:.5,clouds:.52,sky:1}
}
function cloudNoise(){
  const {canvas,g}=surfaceCanvas(256)
  const img=g.createImageData(256,256)
  const r=new Rng(6742)
  for(let i=0;i<img.data.length;i+=4){
    const n=r.int(0,255)
    img.data[i]=img.data[i+1]=img.data[i+2]=n;img.data[i+3]=255
  }
  g.putImageData(img,0,0)
  const tex=texture(canvas,true)
  tex.colorSpace=T.NoColorSpace
  tex.minFilter=T.LinearFilter
  return tex
}
const skyVertex=`
varying vec3 dir;
void main(){
  dir=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  gl_Position.z=gl_Position.w;
}
`
const skyFragment=`
varying vec3 dir;
uniform vec3 topColor;
uniform vec3 horizon;
uniform vec3 clouds;
uniform vec3 sun;
uniform vec3 sunColor;
uniform sampler2D noiseMap;
uniform float clock;
uniform float cloudiness;
uniform float brightness;
uniform float night;
float n(vec2 p){return texture2D(noiseMap,p/256.0).r;}
float fbm(vec2 p){
  mat2 turn=mat2(1.62,1.13,-1.13,1.62);
  float f=0.56*n(p);
  p=turn*p; f+=0.26*n(p);
  p=turn*p; f+=0.14*n(p);
  p=turn*p; f+=0.065*n(p);
  p=turn*p; f+=0.032*n(p);
  return f;
}
void main(){
  vec3 d=normalize(dir);
  float y=max(0.0,d.y);
  float s=max(0.,dot(d,sun));
  float delta=length(d-sun);
  vec3 sky=mix(horizon,topColor,smoothstep(-.055,.56,pow(y,.73)));
  sky += 0.24*sunColor*pow(s,5.0);
  vec2 p=d.xz/(y+.1);
  p.x+=clock*0.007;
  p*=vec2(3.5,6.4);
  float f=fbm(p);
  float layer=smoothstep(0.94-cloudiness,1.37-cloudiness,f)*smoothstep(.005,.14,y);
  float silver=smoothstep(.03,.6,fbm(p-vec2(.12,-.12))-f+.1);
  vec3 body=mix(topColor*.8,clouds,.34+.42*f+silver*.7);
  body+=sunColor*(pow(s,10.)+pow(s,60.))*(.45+silver);
  sky=mix(sky,body,layer*.9);
  sky+=sunColor*(pow(s,40.)*.8+pow(s,280.)*1.5+pow(s,900.)*1.3)*(1.0-layer*.85);
  sky+=sunColor*(1.-smoothstep(.021,.024,delta))*9.0*(1.-layer*.9);
  if(night>.5){
    vec2 cell=d.xz/max(y,.02)*450.0;
    float star=step(.994,n(floor(cell)+.5))*(1.-smoothstep(.0,.24,length(fract(cell)-.5)));
    sky+=vec3(star*.7*smoothstep(.02,.24,y));
  }
  gl_FragColor=vec4(sky*brightness,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
export class Sky {
  readonly style:LightStyle
  readonly sun:T.DirectionalLight
  readonly dome:T.Mesh<T.SphereGeometry,T.ShaderMaterial>
  readonly hemi:T.HemisphereLight
  readonly direction:T.Vector3
  constructor(scene:T.Scene,weather:Weather|'hero'|'hangar',quality:number,sunX=.6,sunZ=-.88) {
    const s=this.style=STYLES[weather]
    scene.fog=new T.FogExp2(s.haze,s.fog)
    this.direction=new T.Vector3(sunX,s.alt,sunZ).normalize()
    this.dome=new T.Mesh(new T.SphereGeometry(1100,32,16),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,depthTest:true,fog:false,
      uniforms:{
        topColor:{value:new T.Color(s.top)},horizon:{value:new T.Color(s.horizon)},clouds:{value:new T.Color(s.cloud)},
        sunColor:{value:new T.Color(s.sun)},sun:{value:this.direction},noiseMap:{value:cloudNoise()},
        clock:{value:0},cloudiness:{value:s.clouds},brightness:{value:s.sky},night:{value:weather==='night'?1:0}
      },vertexShader:skyVertex,fragmentShader:skyFragment
    }))
    this.dome.renderOrder=40
    scene.add(this.dome)
    this.hemi=new T.HemisphereLight(weather==='night'?0x9bbfff:0xcde3ff,s.ground,s.ambient)
    this.sun=new T.DirectionalLight(s.sun,s.power)
    this.sun.castShadow=true
    const sh=this.sun.shadow
    const size=weather==='hero'||weather==='hangar'?24:69
    Object.assign(sh.camera,{left:-size,right:size,bottom:-size,top:size,near:3,far:310})
    sh.camera.updateProjectionMatrix()
    sh.bias=-.00027;sh.normalBias=size*.00093
    sh.mapSize.setScalar([1024,1536,2048][quality])
    scene.add(this.hemi,this.sun,this.sun.target)
    this.place(0,0,0)
  }
  place(x:number,y:number,z:number){
    const p=this.sun.target.position
    p.set(x,y,z)
    this.sun.position.copy(p).addScaledVector(this.direction,145)
  }
  update(camera:T.Camera,time:number){
    this.dome.position.copy(camera.position)
    this.dome.material.uniforms.clock.value=time
  }
}

export function mountains(radius=580,base=-11,scale=1,square=false) {
  const root=new T.Group()
  for(let layer=0;layer<3;layer++){
    const n=212, vertices:number[]=[],colors:number[]=[],indices:number[]=[]
    const color=new T.Color([0x475458,0x626461,0x6c6b64][layer])
    const rng=new Rng(26227+layer)
    for(let k=0;k<=n;k++){
      const a=k/n*TAU
      const x=Math.cos(a),z=Math.sin(a)
      const peak=(39+noise(x*5,z*5,layer+75)*61+noise(x*16,z*16)*27+rng.range(-6,6))*scale*(1+layer*.374)
      for(let j=0;j<4;j++){
        const r=radius/(square?Math.max(Math.abs(x),Math.abs(z)):1)+layer*103+[-118,-54,0,76][j]*scale+rng.range(-9,9)
        const y=base+[-65,peak*.45,peak,-66][j]
        vertices.push(x*r,y,z*r)
        const col=color.clone().multiplyScalar(rng.range(.61,1.32)*(j===2?1.26:.94))
        colors.push(col.r,col.g,col.b)
        if(k<n&&j<3){
          const idx=k*4+j
          indices.push(idx,idx+1,idx+4,idx+4,idx+1,idx+5)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals()
    const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true,fog:false})
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
         outgoingLight=mix(outgoingLight,vec3(0.61,0.53,0.421),0.39+${layer.toFixed(1)}*0.22);
         #include <opaque_fragment>
      `)
    }
    mat.customProgramCacheKey=()=>String(layer)
    root.add(new T.Mesh(g,mat))
  }
  return root
}
