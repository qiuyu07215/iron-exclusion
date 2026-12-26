import * as T from 'three'
import {Rng} from '../core/math'
import {surfaceCanvas,texture,weatheredTexture} from './textures'
import {detailMaterial} from './ground'
import { Batch } from './geometry'

function deckTexture(hangar:boolean){
  const {canvas,g}=surfaceCanvas(2048)
  const r=new Rng(785)
  g.scale(32,32);g.translate(32,32)
  g.fillStyle=hangar?'#18232a':'#353738'
  g.fillRect(-32,-32,64,64)
  for(let i=-8;i<8;i++)for(let j=-8;j<8;j++){
    const x=i*4,y=j*4
    const v=r.int(-9,11)
    g.fillStyle=hangar?`rgb(${57+v},${67+v},${74+v})`:`rgb(${122+v},${120+v},${109+v})`
    g.fillRect(x+.017,y+.017,3.966,3.966)
    if(hangar){
      g.strokeStyle='#6a7278';g.lineWidth=.018;g.strokeRect(x+.136,y+.136,3.728,3.728)
      for(const a of [.24,3.76])for(const b of [.24,3.76]){
        g.beginPath();g.arc(x+a,y+b,.051,0,6.29);g.fillStyle='#172429';g.fill()
      }
    }
  }
  g.save()
  if(!hangar){
    g.rotate(-.41)
    for(const x of [-6.4,6.4]){
      g.fillStyle='#e3b14a';g.fillRect(x,-32,.169,64)
      g.fillStyle='#e5d6ab';g.fillRect(x+.212,-32,.045,64)
    }
    for(let i=-34;i<34;i++){
      g.fillStyle='#dfb759'
      g.beginPath();g.moveTo(i,5.291);g.lineTo(i+.45,5.291);g.lineTo(i-.16,6.05);g.lineTo(i-.61,6.05);g.fill()
    }
    g.fillStyle='#e0d5b8';g.fillRect(-32,6.191,64,.112)
    for(let i=-12;i<12;i++){
      g.fillStyle='#c6bda0'
      g.fillRect(-23,i*3,.29,1.58);g.fillRect(10,i*3,.29,1.58)
    }
    g.font='bold 2.85px Bahnschrift,sans-serif';g.fillStyle='#e4d5ae';g.fillText('17',.83,5.04)
  }
  g.restore()
  const wear=g.createRadialGradient(0,0,0,0,0,1)
  wear.addColorStop(0,hangar?'#0808104d':'#27262780');wear.addColorStop(1,'#16161500')
  for(let i=0;i<1600;i++){
    const x=r.range(-28,28),y=r.range(-28,28)
    g.save();g.translate(x,y);g.scale(r.range(.18,3.14),r.range(.09,1.76))
    g.fillStyle=wear;g.fillRect(-1,-1,2,2);g.restore()
  }
  for(let i=0;i<26000;i++){
    const x=r.range(-18,18),y=r.range(-18,18)
    g.fillStyle=r.pick(['#18192544','#a9978180','#11111122','#f6e9c044'])
    g.fillRect(x,y,r.range(.01,.167),r.range(.01,.062))
  }
  if(!hangar)for(let i=0;i<400;i++){
    const x=r.range(-26,26),y=r.range(-22,11)
    g.beginPath();g.moveTo(x,y)
    g.strokeStyle='#201f239c';g.lineWidth=r.range(.009,.043)
    for(let j=1;j<=9;j++)g.lineTo(x+j*.134+r.range(-.19,.19),y-j*.137+r.range(-.24,.24))
    g.stroke()
  }
  g.save();g.scale(7.6,5.4);g.fillStyle=wear;g.fillRect(-1,-1,2,2);g.restore()
  return texture(canvas)
}
export function stageFloor(hangar:boolean) {
  const plane=new T.PlaneGeometry(64,64)
  const colors=new Float32Array(12).fill(1)
  plane.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const material=detailMaterial(deckTexture(hangar),weatheredTexture(.9))
  material.roughness=hangar?.54:.83
  material.metalness=hangar?.33:.085
  material.onBeforeCompile=shader=>{
    shader.uniforms.grit={value:material.userData.grain}
    shader.fragmentShader='uniform sampler2D grit;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 grain=texture2D(grit,vMapUv*17.0).rgb;
      diffuseColor.rgb*=grain*1.14;
    `)
  }
  const mesh=new T.Mesh(plane,material)
  mesh.rotation.x=-Math.PI*.5;mesh.receiveShadow=true
  return mesh
}
export function platform(b:Batch,glow:Batch){
  b.cyl(0x202e35,0,.042,0,11.42,.13,64)
  b.cyl(0x4c5659,0,.117,0,10.65,.124,64)
  b.cyl(0x333d44,0,.178,0,9.82,.065,64)
  b.cyl(0x4d5554,0,.218,0,9.45,.071,64)
  b.ring(0x989782,0,.24,0,4.29,.007,Math.PI*.5,0,0,64)
  for(let i=0;i<48;i++){
    const a=Math.PI*2*i/48,s=Math.sin(a),c=Math.cos(a)
    b.box(i%2?0xc98b35:0x252b30,s*5.16,.183,c*5.16,.64,.041,.28,0,a)
    b.box(0x222c32,s*4.61,.252,c*4.61,.09,.032,.255,0,a)
    if(i%3===0){
      glow.box(0xffcd80,s*5.53,.131,c*5.53,.556,.023,.085,0,a)
      b.box(0x172832,s*5.53,.11,c*5.53,.67,.027,.173,0,a)
    }
  }
}
