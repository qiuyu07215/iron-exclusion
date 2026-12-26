import * as T from 'three'
import { Rng, clamp, noise } from '../core/math'
export function surfaceCanvas(w:number,h=w) {
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d')!
  return {canvas,g}
}
export function texture(canvas:HTMLCanvasElement,tile=false){
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  if(tile)tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=4
  return tex
}
// Keep immutable source pixels, with independent disposable GPU textures per scene.
const weathered=new Map<number,HTMLCanvasElement>()
export function weatheredTexture(amount=.8) {
  const source=weathered.get(amount)
  if(source)return texture(source,true)
  const {canvas,g}=surfaceCanvas(512)
  const rng=new Rng(87123)
  const data=g.createImageData(512,512)
  for(let j=0;j<512;j++){
    for(let i=0;i<512;i++){
      const k=(j*512+i)*4
      const fine=rng.range(-27,23)+(noise(i*.1,j*.09)-.5)*32+(noise(i*.018,j*.02)-.5)*36
      const c=clamp(251+amount*(fine-14),0,255)
      data.data[k]=data.data[k+1]=data.data[k+2]=c
      data.data[k+3]=255
    }
  }
  g.putImageData(data,0,0)
  for(let i=0;i<970;i++){
    const x=rng.int(0,512),y=rng.int(0,512)
    g.fillStyle=rng.chance(.25)?'rgba(72,56,38,.21)':'rgba(255,255,255,.23)'
    g.fillRect(x,y,rng.range(.5,6),rng.range(.4,1.5))
  }
  if(weathered.size<8)weathered.set(amount,canvas)
  return texture(canvas,true)
}
export function puffTexture(ring=false){
  const {canvas,g}=surfaceCanvas(96)
  const grad=g.createRadialGradient(48,48,0,48,48,48)
  grad.addColorStop(0,ring?'rgba(255,255,255,0)':'#fff')
  grad.addColorStop(.42,ring?'rgba(255,255,255,0)':'rgba(255,255,255,.49)')
  grad.addColorStop(.82,ring?'rgba(255,255,255,.86)':'rgba(255,255,255,.08)')
  grad.addColorStop(1,'rgba(255,255,255,0)')
  g.fillStyle=grad;g.fillRect(0,0,96,96)
  return texture(canvas)
}

export function signTexture(text:string,base:string,ink:string,sub='',stripes=false) {
  const {canvas,g}=surfaceCanvas(512,192)
  g.fillStyle=base;g.fillRect(0,0,512,192)
  g.fillStyle=ink
  if(stripes){
    for(let i=-50;i<540;i+=45){
      g.beginPath();g.moveTo(i,0);g.lineTo(i+24,0);g.lineTo(i+6,23);g.lineTo(i-18,23);g.fill()
    }
  }else {g.fillRect(0,0,512,5);g.fillRect(0,187,512,5)}
  g.font='bold 100px "Bahnschrift","Microsoft YaHei",sans-serif'
  g.textAlign='center';g.textBaseline='middle'
  g.fillText(text,256,sub?85:103,462)
  if(sub){g.font='bold 29px "Bahnschrift",sans-serif';g.fillText(sub,256,157,458)}
  const r=new Rng(199)
  for(let i=0;i<2600;i++){
    g.fillStyle='rgba(41,30,19,.17)'
    g.fillRect(r.int(0,511),r.int(0,191),r.range(.5,4),r.range(.5,2))
  }
  return texture(canvas)
}
