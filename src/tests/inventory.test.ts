import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ITEMS} from '../config/items'
import {Rng} from '../core/math'
import {cleanBag,copyBag,moveAll,put,quantity,reorder,sortBag,take,transfer,units,volume,worth,type Bag} from '../inventory/bag'
import {CACHE_NAMES,loot,unseal,type CacheKind,type Cache} from '../inventory/loot'
test('unique original items span five rarities, seven salvage families and a prototype family',()=>{
  assert.ok(ITEMS.length>=30)
  for(const k of ['id','name','path'] as const)assert.equal(new Set(ITEMS.map(i=>i[k])).size,ITEMS.length)
  assert.equal(new Set(ITEMS.map(i=>i.rarity)).size,5)
  assert.equal(new Set(ITEMS.filter(i=>i.group<7).map(i=>i.group)).size,7)
  assert.equal(ITEMS.filter(i=>i.group===7).length,6)
  assert.ok(ITEMS.every(i=>i.size>0&&i.value>0))
})
test('loot generation is seeded and first unseal bonus applies once',()=>{
  const a=new Rng(444),b=new Rng(444)
  for(const k of Object.keys(CACHE_NAMES) as CacheKind[]){
    if(k==='drop')continue
    for(let i=0;i<100;i++){
      const bag=loot(a,k,'lab')
      assert.deepEqual(bag,loot(b,k,'lab'))
      assert.ok(worth(bag)>0)
    }
  }
  const c:Cache={x:0,z:0,id:1,bag:[],zone:'yard',kind:'supply',opened:false,discovered:false}
  unseal(c,true,a);unseal(c,true,a)
  assert.equal(units(c.bag),1)
})
test('stacking and partial transfer never lose volume or credits',()=>{
  const a:Bag=[], b:Bag=[]
  put(a,'scrap',5);put(a,'scrap',3);put(a,'bolt',2)
  assert.equal(a.length,2);assert.equal(volume(a),26)
  const value=worth(a)
  assert.equal(transfer(a,b,'scrap',9,10),3)
  assert.equal(moveAll(a,b,10),1)
  assert.equal(quantity(b,'bolt'),1)
  assert.equal(volume(b),10)
  assert.equal(worth(b)+worth(a),value)
  assert.equal(transfer(b,b,'scrap',5),0)
  assert.equal(take(b,'bolt',-1),0)
  assert.equal(put(b,'scrap',.5),0)
  assert.ok(reorder(b,'scrap','bolt'));assert.equal(b[0].id,'bolt')
  sortBag(b);assert.equal(b[0].id,'scrap')
  const copy=copyBag(b);take(b,'scrap',1);assert.equal(volume(copy),10)
  assert.deepEqual(cleanBag([{id:'__proto__',qty:4},{id:'wire',qty:2},{id:'no',qty:2}]),[{id:'wire',qty:2}])
})
