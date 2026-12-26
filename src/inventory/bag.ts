import {ITEM,isItem} from '../config/items'
export interface Stack {id:string;qty:number}
export type Bag=Stack[]
export const units=(bag:Bag)=>bag.reduce((a,b)=>a+b.qty,0)
export const volume=(bag:Bag)=>bag.reduce((a,b)=>a+b.qty*ITEM[b.id].size,0)
export const worth=(bag:Bag)=>bag.reduce((a,b)=>a+b.qty*ITEM[b.id].value,0)
export const quantity=(bag:Bag,id:string)=>bag.find(s=>s.id===id)?.qty??0
export const copyBag=(bag:Bag):Bag=>bag.map(s=>({...s}))

export function put(bag:Bag,id:string,qty:number,capacity=Infinity){
  if(!isItem(id)||!Number.isSafeInteger(qty)||qty<=0)return 0
  const n=Math.min(qty,Math.floor((capacity-volume(bag))/ITEM[id].size))
  if(n<=0||!Number.isSafeInteger(n))return 0
  const stack=bag.find(s=>s.id===id)
  if(stack){
    if(!Number.isSafeInteger(stack.qty+n))return 0
    stack.qty+=n
  }else bag.push({id,qty:n})
  return n
}
export function take(bag:Bag,id:string,qty:number){
  if(!Number.isSafeInteger(qty)||qty<=0)return 0
  const i=bag.findIndex(s=>s.id===id)
  if(i<0)return 0
  const n=Math.min(qty,bag[i].qty)
  bag[i].qty-=n
  if(!bag[i].qty)bag.splice(i,1)
  return n
}
export function transfer(from:Bag,to:Bag,id:string,qty:number,limit=Infinity){
  if(from===to||!Number.isSafeInteger(qty)||qty<=0)return 0
  const n=put(to,id,Math.min(qty,quantity(from,id)),limit)
  return take(from,id,n)
}
export function moveAll(from:Bag,to:Bag,limit=Infinity){
  let moved=0
  for(const s of copyBag(from))moved+=transfer(from,to,s.id,s.qty,limit)
  return moved
}
export function reorder(bag:Bag,source:string,target:string) {
  const i=bag.findIndex(s=>s.id===source),j=bag.findIndex(s=>s.id===target)
  if(i<0||i===j)return false
  bag.splice(j<0?bag.length:j,0,bag.splice(i,1)[0])
  return true
}
export function sortBag(bag:Bag) {
  bag.sort((a,b)=>ITEM[b.id].rarity-ITEM[a.id].rarity||ITEM[b.id].value-ITEM[a.id].value)
}
export function cleanBag(value:unknown,limit=Infinity){
  const b:Bag=[]
  if(Array.isArray(value))for(const item of value){
    if(isItem(item?.id)&&Number.isSafeInteger(item.qty)&&item.qty>0&&item.qty<=1e7)put(b,item.id,item.qty,limit)
  }
  return b
}
