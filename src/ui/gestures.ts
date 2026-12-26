import type { Selection,Source } from './inventory'

export interface Handlers {
  action(act:string,id:string,el:HTMLElement):void
  drag(from:Selection,to:Source|'drop',target:string):void
  spin(delta:number):void
  inspectPart(x:number,y:number):void
  changeSetting(el:HTMLInputElement):void
  seed(input:HTMLInputElement):void
  map(canvas:HTMLCanvasElement,e:MouseEvent):void
}
export function gestures(handler:Handlers){
  let spin:HTMLElement|undefined,drag:Selection|undefined,lastX=0,travel=0
  document.addEventListener('click',e=>{
    if(!(e.target instanceof Element))return
    if(e.target instanceof HTMLCanvasElement&&e.target.id==='region'){handler.map(e.target,e);return}
    const el=e.target.closest<HTMLElement>('[data-act]')
    if(!el||el.matches(':disabled'))return
    handler.action(el.dataset.act!,el.dataset.id||'',el)
  })
  document.addEventListener('dblclick',e=>{
    if(!(e.target instanceof Element))return
    const item=e.target.closest<HTMLElement>('.slot[data-id][data-act]')
    if(item&&item.dataset.from!=='store')handler.action('move-stack',item.dataset.id!,item)
  })
  document.addEventListener('pointerdown',e=>{
    if(e.button!==0||!(e.target instanceof Element)||e.target.closest('button'))return
    const el=e.target.closest<HTMLElement>('[data-drag="spin"]')
    if(el){travel=0;spin=el;lastX=e.clientX;el.setPointerCapture(e.pointerId)}
  })
  document.addEventListener('pointermove',e=>{
    if(spin){
      travel+=Math.abs(e.clientX-lastX)
      handler.spin((e.clientX-lastX)*.011)
      lastX=e.clientX
    }
  })
  document.addEventListener('pointerup',e=>{
    const hit=spin?.classList.contains('component-view')&&travel<5
    spin=undefined
    if(hit)handler.inspectPart(e.clientX,e.clientY)
  })
  document.addEventListener('pointercancel',()=>{spin=undefined})
  document.addEventListener('dragstart',e=>{
    if(!(e.target instanceof Element))return
    const el=e.target.closest<HTMLElement>('[draggable=true][data-id]')
    if(!el||!e.dataTransfer)return
    drag={from:el.dataset.from as Source,id:el.dataset.id!}
    e.dataTransfer.setData('text/plain',drag.id)
    e.dataTransfer.effectAllowed='move'
  })
  document.addEventListener('dragover',e=>{
    if(drag&&e.target instanceof Element&&e.target.closest('[data-list]'))e.preventDefault()
  })
  document.addEventListener('drop',e=>{
    if(!drag||!(e.target instanceof Element))return
    e.preventDefault()
    const el=e.target.closest<HTMLElement>('[data-list]'),id=e.target.closest<HTMLElement>('.slot[data-id]')?.dataset.id
    if(el)handler.drag(drag,el.dataset.list as Source|'drop',id||'')
    drag=undefined
  })
  document.addEventListener('dragend',()=>{drag=undefined})
  document.addEventListener('input',e=>{
    if(e.target instanceof HTMLInputElement&&e.target.dataset.setting)handler.changeSetting(e.target)
  })
  document.addEventListener('change',e=>{
    if(e.target instanceof HTMLInputElement&&e.target.id==='seed')handler.seed(e.target)
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target instanceof HTMLInputElement&&e.target.id==='seed'){e.preventDefault();e.target.blur()}
  })
}
