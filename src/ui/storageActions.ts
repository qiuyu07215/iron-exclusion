import type {Session} from '../core/session'
import {type Bag,quantity,reorder,sortBag} from '../inventory/bag'
import {type Selection,type Source,inspection} from './inventory'
import {prototypeId} from '../config/vehicles'
import {ITEM} from '../config/items'
import type {Desk} from './base'

export class StorageActions {
  selected?:Selection
  constructor(private session:Session,private desk:Desk,
    private paint:()=>void, private alert:(s:string)=>void,private close:()=>void,private picked:()=>void){}
  reset(){this.selected=undefined;this.desk.selection=undefined}
  private source(from:Source):Bag|undefined{
    const s=this.session
    return from==='store'?s.profile?.stock:from==='bag'?s.run?.bag:s.box?.bag
  }
  select(from:Source,id:string){
    const b=this.source(from)
    if(!b||!quantity(b,id))return
    const current={from,id}
    if(from==='store')this.desk.selection=current
    else this.selected=current
    // Keep the original item nodes so that a second click can form a real double-click.
    const root=document.querySelector(from==='store'?'.warehouse-pane':'.loot-dialog')
    if(!root)return
    for(const item of root.querySelectorAll<HTMLElement>('.slot[data-id]')){
      item.classList.toggle('selected',item.dataset.from===from&&item.dataset.id===id)
    }
    const inspect=root.querySelector('.inspect')
    if(!inspect)return
    const html=inspection(b,current,from==='store')
    inspect.outerHTML=from==='store'||this.session.box?html:html.replace('放入容器','丢弃此组').replace('转移 1 件','丢弃 1 件')
  }
  transfer(action:'move-stack'|'move-one',selection=this.selected,drop=false){
    const {run,box}=this.session
    if(!run||!selection||selection.from==='store')return
    const bag=this.source(selection.from)
    if(!bag)return
    const fromBag=selection.from==='bag',id=selection.id
    const qty=action==='move-one'?1:quantity(bag,id)
    const n=run.move(drop?undefined:box,fromBag,id,qty)
    if(n){
      this.picked()
      if(!quantity(bag,id))this.selected=undefined
      if(!fromBag&&prototypeId(id))this.alert('回收试制件　'+ITEM[id].name+'　按 G 现场改装')
      else if(n<qty)this.alert('容量不足，只转移了 '+n+' 件')
      else if(fromBag&&(!box||drop))this.alert('已放入地面货袋　'+ITEM[id].name+' ×'+n)
      this.session.persist();this.paint()
    }else this.alert('容量不足，无法转移')
  }
  all(){
    const {run,box}=this.session
    if(!run||!box)return
    const parts=box.bag.filter(s=>prototypeId(s.id)).map(s=>({id:s.id,qty:quantity(run.bag,s.id)}))
    const n=run.takeAll(box)
    const part=parts.find(s=>quantity(run.bag,s.id)>s.qty)
    if(n){
      this.session.persist();this.picked()
      if(box.bag.length){
        this.alert('已拾取 '+n+' 件，剩余物资超过容量')
        this.selected=undefined;this.paint()
      }else{
        this.close()
        this.alert(part?'获得 '+ITEM[part.id].name+'　按 G 现场改装':'已拾取 '+n+' 件物资')
      }
    }else if(!box.bag.length)this.close()
    else this.alert('货舱容量不足')
  }
  sort(which:Source){
    const b=this.source(which)
    if(!b)return
    sortBag(b);this.session.persist();this.paint()
  }
  drag(from:Selection,to:Source|'drop',target:string){
    const bag=this.source(from.from)
    if(!bag)return
    if(from.from===to){
      if(reorder(bag,from.id,target)){this.session.persist();this.paint()}
    }else if(to!=='store'&&from.from!=='store'){
      this.transfer('move-stack',from,to==='drop')
    }
  }
}
