import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fresh,levelOf} from '../progression/profile'
import {activeTasks,CONTRACTS,checkTasks} from '../progression/contracts'
import {resolveRaid} from '../progression/resolve'
import {begin} from '../economy/base'
import {put,worth} from '../inventory/bag'
import {Raid} from '../gameplay/raid'
import {Layout} from '../world/layout'
import {DISTRICTS, PORTS} from '../config/map'

const layout=new Layout()
test('success stores loot, cumulative tasks pay once and result cannot be double redeemed',()=>{
  const p=fresh(),a=begin(p,314)!
  const raid=new Raid(a,layout)
  put(raid.bag,'wire',6)
  raid.evac.current=PORTS[0]
  const r=raid.finish('extracted')
  assert.equal(activeTasks(p).length,3)
  const result=resolveRaid(p,r)!
  assert.deepEqual(result.tasks,['T11','T21'])
  assert.equal(worth(p.stock),144)
  assert.equal(p.totals.wins,1)
  assert.ok(result.credits>0&&result.xp>0)
  assert.deepEqual(checkTasks(p),[])
  assert.equal(resolveRaid(p,r),undefined)
  assert.equal(worth(p.stock),144)
})
test('loss does not touch prior warehouse or require money to start again',()=>{
  for(const cause of ['broken','abort','timeout'] as const){
    const p=fresh();p.credits=0;put(p.stock,'wire',1)
    const raid=new Raid(begin(p,316)!,layout)
    put(raid.bag,'cpu',2)
    raid.p.hp=0
    const report=resolveRaid(p,raid.finish(cause))!
    assert.ok(report.rescued);assert.ok(p.hp.atlas>0)
    assert.equal(worth(p.stock),24)
    assert.equal(p.credits,0)
    assert.ok(begin(p,317))
  }
})
test('all contract paths are unlockable, do not repeat, and retain prior discoveries',()=>{
  const p=fresh()
  p.totals.regions=DISTRICTS.map(d=>d.id)
  assert.equal(checkTasks(p).length,0)
  Object.assign(p.totals,{wins:3,recovered:40,opened:20,parts:27,data:14,event:2,highest:5000,ports:['a','b','c'],
    scans:2,equipped:['s1','b1','p1','c1','r1','v1'],robots:12,elites:1})
  p.unlocked.push('mason')
  p.modules.push('dynamo','magnet','phase','tide')
  p.totals.equipped.push('dynamo','magnet','tide')
  assert.equal(checkTasks(p).length,CONTRACTS.length)
  assert.equal(checkTasks(p).length,0);assert.deepEqual(activeTasks(p),[])
  assert.ok(levelOf(p)>=4)
})
