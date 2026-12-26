import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fresh, levelOf,threshold} from '../progression/profile'
import {begin,buy,buyKit,equip,repair,repairCost,select,sell,sellAll,unlock} from '../economy/base'
import {MODULES,statsFor} from '../config/vehicles'
import {put,quantity} from '../inventory/bag'
import {pilot} from '../gameplay/combat'
import {ECON} from '../config/rules'

test('sell stacks, sell all, repair with funds or components and buy supplies',()=>{
  const p=fresh()
  put(p.stock,'wire',4);put(p.stock,'gel',2)
  assert.equal(sell(p,'wire',5).ok,false)
  assert.ok(sell(p,'wire',2).ok)
  assert.equal(p.credits,ECON.startingCredits+48)
  p.hp.atlas-=63
  assert.equal(repairCost(p),63*ECON.repairUnit)
  assert.ok(repair(p,true).ok);assert.equal(quantity(p.stock,'gel'),1)
  assert.ok(repair(p).ok);assert.equal(repairCost(p),0)
  assert.ok(sellAll(p).ok);assert.equal(p.stock.length,0)
  assert.ok(buyKit(p).ok);assert.ok(buyKit(p).ok)
  assert.equal(buyKit(p).ok,false)
  assert.equal(begin(p,25)?.kits,3)
  assert.equal(begin(p,25),undefined);assert.equal(buy(p,'v1').ok,false)
})
test('levels and funds gate purchases. Every module changes live pilot properties',()=>{
  const p=fresh()
  assert.equal(levelOf(p),1)
  assert.equal(unlock(p,'mason').ok,false);assert.equal(select(p,'mason').ok,false)
  assert.equal(equip(p,'drive','v1').ok,false)
  p.credits=50000
  assert.equal(buy(p,'p2').ok,false)
  p.xp=threshold(7);assert.equal(levelOf(p),7)
  assert.ok(unlock(p,'mason').ok)
  assert.equal(select(p,'atlas').ok,true)
  for(const m of MODULES){
    assert.ok(buy(p,m.id).ok)
    assert.ok(!buy(p,m.id).ok)
    assert.ok(equip(p,m.slot,m.id).ok)
    const hero=pilot(p.selected,p.fit.atlas,p.hp.atlas,1)
    for(const [key,value] of Object.entries(m.effects)){
      const k=key as keyof typeof hero.stats
      assert.equal(hero.stats[k],(statsFor('atlas')[k]??0)+value)
    }
    assert.ok(equip(p,m.slot).ok)
    assert.deepEqual(statsFor('atlas',p.fit.atlas),statsFor('atlas'))
  }
})
test('partial repairs cannot overspend and vehicle fittings are independent',()=>{
  const p=fresh()
  buy(p,'v1');equip(p,'drive','v1')
  select(p,'courier')
  assert.equal(p.fit.courier.drive,undefined)
  p.credits=8;p.hp.courier=29
  assert.ok(repair(p).ok);assert.equal(p.credits,2);assert.equal(p.hp.courier,31)
  assert.equal(repair(p).ok,false);assert.equal(p.credits,2)
})
