import {BRIDGES, DISTRICTS, HALF, SPAWN, POOLS, PORTS, ROWS} from '../config/map'
import {TRAILS} from '../world/trails'
import type {Raid} from '../gameplay/raid'
import type {Plan} from '../world/sortie'
import {Rng, clamp,type Point} from '../core/math'
import {elevation,riverZ} from '../world/terrain'
import type {Layout} from '../world/layout'
import {marked} from '../gameplay/contacts'

export const MAP_HALF=HALF+28
const SIDE=1536,N=MAP_HALF*2,GRID=HALF/4
const mapX=(v:number)=>(v+MAP_HALF)*SIDE/N
function atlas(layout:Layout,overview=false){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=SIDE
  const g=canvas.getContext('2d')!
  const r=new Rng(544)
  g.fillStyle='#142127';g.fillRect(0,0,SIDE,SIDE)
  const k=SIDE/N
  g.scale(k,k);g.translate(MAP_HALF,MAP_HALF)
  g.fillStyle='#263836';g.fillRect(-HALF,-HALF,HALF*2,HALF*2)
  const step=4
  for(let x=-HALF;x<HALF;x+=step)for(let z=-HALF;z<HALF;z+=step){
    const y=elevation(x,z)
    const relief=clamp(y+3,0,42)
    const v=Math.round(r.range(0,4)+relief*.72)
    g.fillStyle=`rgb(${33+v},${49+v},${48+Math.floor(v*.6)})`
    g.fillRect(x,z,4.5,4.5)
    if(y>3&&Math.floor(y/4)!==Math.floor(elevation(x+4,z+2)/4)){
      g.fillStyle='#91a37736';g.fillRect(x,z,3.86,1.1)
    }
  }
  g.lineCap='round'
  g.beginPath()
  for(let x=-HALF;x<=HALF;x+=2)g.lineTo(x,riverZ(x))
  g.strokeStyle='#3b6874';g.lineWidth=18;g.stroke()
  for(const p of POOLS){
    g.fillStyle='#3b6874';g.strokeStyle='#709483';g.lineWidth=2
    g.beginPath();g.ellipse(p.x,p.z,p.rx,p.rz,0,0,Math.PI*2);g.fill();g.stroke()
  }
  for(const path of TRAILS){
    g.beginPath()
    for(const p of path)g.lineTo(p.x,p.z)
    g.strokeStyle='#a38c67bc';g.lineWidth=6.4;g.stroke()
  }
  if(!overview)for(const d of DISTRICTS){
    g.fillStyle=d.risk===3?'#ad6d4733':'#827a5038'
    g.beginPath();g.arc(d.x,d.z,d.r*.863,0,Math.PI*2);g.fill()
    g.lineWidth=1.2;g.setLineDash([4,6]);g.strokeStyle=d.risk===3?'#c4805991':'#cdad616e';g.stroke()
    g.setLineDash([])
  }
  for(const x of BRIDGES){
    g.fillStyle='#1b2426';g.fillRect(x-6,-HALF,12,HALF*2)
    g.fillStyle='#64716a';g.fillRect(x-4,-HALF,8,HALF*2)
  }
  for(const z of ROWS){
    g.fillStyle='#64716a';g.fillRect(-HALF,z-4,HALF*2,8)
  }
  if(!overview)for(const p of layout.props){
    const tree=p.kind==='pine'||p.kind==='birch'
    if(tree||p.kind==='rock'){
      g.fillStyle=tree?'#5371578c':'#685f53a3'
      g.beginPath();g.arc(p.x,p.z,p.w*.56,0,Math.PI*2);g.fill()
    }else{
      g.fillStyle='#11191c'
      g.fillRect(p.x-p.w*.5+1.4,p.z-p.d*.5+2.4,p.w,p.d)
      g.fillStyle=p.h>=12?'#848678':'#656860'
      g.fillRect(p.x-p.w*.5,p.z-p.d*.5,p.w,p.d)
    }
  }
  g.strokeStyle='#dfe8d321';g.lineWidth=.87
  for(let i=-HALF;i<=HALF;i+=GRID){
    g.beginPath();g.moveTo(-HALF,i);g.lineTo(HALF,i);g.moveTo(i,-HALF);g.lineTo(i,HALF);g.stroke()
  }
  g.strokeStyle='#d8975855';g.lineWidth=2;g.strokeRect(-HALF,-HALF,HALF*2,HALF*2)
  g.fillStyle='#94a69c';g.font='bold 22px Consolas';g.textAlign='center';g.textBaseline='middle'
  for(let i=0;i<8;i++){
    g.fillText(String.fromCharCode(65+i),-HALF+(i+.5)*GRID,-HALF-13)
    g.fillText(String(i+1),-HALF-14,-HALF+(i+.5)*GRID)
  }
  return canvas
}
export function pointOnMap(canvas:HTMLCanvasElement,e:MouseEvent) {
  const b=canvas.getBoundingClientRect()
  return {x:clamp((e.clientX-b.left)/b.width*N-MAP_HALF,-HALF,HALF),z:clamp((e.clientY-b.top)/b.height*N-MAP_HALF,-HALF,HALF)}
}
export class Cartography {
  private overview:HTMLCanvasElement
  private ground:HTMLCanvasElement
  constructor(layout:Layout){this.ground=atlas(layout);this.overview=atlas(layout,true)}
  paint(canvas:HTMLCanvasElement,spec:Plan,run?:Raid,mini=false) {
    const ctx=canvas.getContext('2d')!
    const center=mini&&run?run.p:{x:0,z:0}
    const range=mini?97:MAP_HALF
    const width=canvas.width,scale=width/(range*2),factor=width/(mini?210:650)
    const from=mapX(-range+center.x),top=mapX(-range+center.z),area=range/MAP_HALF*SIDE
    ctx.fillStyle='#101b20';ctx.fillRect(0,0,width,width)
    if(!mini){
      // Keep the navigation grid and terrain hints, expose full detail only locally.
      ctx.globalAlpha=.45
      ctx.drawImage(this.overview,from,top,area,area,0,0,width,width)
      ctx.globalAlpha=1
      ctx.save()
      ctx.beginPath()
      const reveal=(p:Point,r:number)=>{
        const x=width/2+p.x*scale,y=width/2+p.z*scale
        ctx.moveTo(x+r*scale,y);ctx.arc(x,y,r*scale,0,Math.PI*2)
      }
      reveal(run?.p??SPAWN,145)
      for(const d of DISTRICTS)if(run?.visited.includes(d.id))reveal(d,d.r+25)
      ctx.clip()
    }
    ctx.drawImage(this.ground,from,top,area,area,0,0,width,width)
    if(!mini)ctx.restore()
    const point=(p:Point)=>({x:width/2+(p.x-center.x)*scale,y:width/2+(p.z-center.z)*scale})
    function dot(p:Point,r:number,c:string,square=false){
      const {x,y}=point(p),d=r*factor
      ctx.fillStyle=c;ctx.strokeStyle='#0d1a1a';ctx.lineWidth=1.18*factor
      ctx.beginPath()
      if(square)ctx.rect(x-d,y-d,d*2,d*2)
      else ctx.arc(x,y,d,0,Math.PI*2)
      ctx.fill();ctx.stroke()
    }
    function label(x:number,y:number,text:string,color:string,size:number,bg=true){
      ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font=`bold ${size*factor}px "Bahnschrift","Microsoft YaHei",sans-serif`
      const w=ctx.measureText(text).width+factor*13
      if(bg){
        ctx.fillStyle='#0a131bde';ctx.fillRect(x-w/2,y-factor*(size*.5+4),w,(size+8)*factor)
      }
      ctx.fillStyle=color;ctx.fillText(text,x,y+.25*factor)
    }
    if(!mini)for(const d of DISTRICTS){
      if(!run?.adjacent(d))continue
      const pt=point(d)
      label(pt.x,pt.y-21*factor,run.visited.includes(d.id)?d.label:'? '+d.code,run?.markedArea===d?'#70e5ff':'#eee5ca',16)
    }
    if(run?.p.scan){
      const pt=point(run.p)
      ctx.beginPath();ctx.arc(pt.x,pt.y,run.p.stats.scan*scale,0,Math.PI*2)
      ctx.fillStyle='#61ffff0b';ctx.fill();ctx.strokeStyle='#52d0ce99';ctx.lineWidth=1.5*factor;ctx.stroke()
    }
    if(run){
      for(const box of run.boxes){
        if(!box.bag.length||!box.discovered||box.kind==='signal')continue
        dot(box,mini?2.7:3.84,box.kind==='rare'?'#d9a4ff':'#f0cc80',true)
      }
      for(const b of run.combat.bots){
        if(!marked(run.p,b,run.layout.index))continue
        if(b.state!=='attack'&&!b.lockTime&&b.id!==run.p.target)continue
        dot(b,mini?3.4:4,b.state==='sleep'?'#92c4cd':'#ff7659')
      }
    }
    if(!run||run.signal.bag.length){
      const pt=point(run?.signalTarget??spec.district)
      label(pt.x,pt.y,'◆','#ffad44',mini?14:21,false)
    }
    for(const p of PORTS){
      if(!spec.ports.includes(p))continue
      const pt=point(p)
      const size=(mini?6:10)*factor
      ctx.fillStyle='#20483f';ctx.strokeStyle='#68edbf';ctx.lineWidth=2*factor
      ctx.beginPath();ctx.arc(pt.x,pt.y,size,0,Math.PI*2);ctx.fill();ctx.stroke()
      if(!mini){
        label(pt.x,pt.y,'↗','#adffcf',14,false)
        const south=p.id==='south'
        const anchor=clamp(pt.x+(south?58:0)*factor,51*factor,width-51*factor)
        label(anchor,pt.y+(south?0:24)*factor,p.name,'#92eeca',13)
      }
    }
    const player=run?.p??{x:0,z:324,yaw:0,upper:0}
    const at=point(player)
    if(run?.marker){
      const pt=point(run.marker)
      ctx.beginPath();ctx.setLineDash([4*factor,4*factor])
      ctx.moveTo(at.x,at.y);ctx.lineTo(pt.x,pt.y)
      ctx.strokeStyle='#70dcef';ctx.lineWidth=1.6*factor;ctx.stroke();ctx.setLineDash([])
      label(pt.x,pt.y,'◇','#72efff',22,false)
    }
    if(mini&&run){
      const target=run.activeHint
      const off=point(target)
      const t=Math.min(1,(width*.46)/Math.max(1,Math.abs(off.x-at.x),Math.abs(off.y-at.y)))
      if(t<1){
        ctx.save();ctx.translate(at.x+(off.x-at.x)*t,at.y+(off.y-at.y)*t);ctx.rotate(Math.atan2(off.x-at.x,at.y-off.y))
        ctx.fillStyle=run.marker?'#6fdbff':target.name==='入区补给'?'#ffae44':'#6affc2'
        ctx.beginPath();ctx.moveTo(0,-6*factor);ctx.lineTo(5*factor,4*factor);ctx.lineTo(-5*factor,4*factor);ctx.fill()
        ctx.restore()
      }
    }
    ctx.save();ctx.translate(at.x,at.y);ctx.scale(factor,factor)
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,mini?51:29,player.upper-Math.PI/2-.524,player.upper-Math.PI/2+.524)
    ctx.fillStyle='#ecfaf534';ctx.fill()
    ctx.rotate(player.yaw)
    ctx.beginPath();ctx.moveTo(0,-11);ctx.lineTo(7,8);ctx.lineTo(0,5);ctx.lineTo(-7,8);ctx.closePath()
    ctx.lineWidth=2;ctx.strokeStyle='#0c1819';ctx.stroke();ctx.fillStyle='#fdfbdf';ctx.fill();ctx.restore()
  }
}
