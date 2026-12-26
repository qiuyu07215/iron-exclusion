import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Session} from '../core/session'
import {fresh} from '../progression/profile'
import {encodeSave,SaveStore,SAVE_KEY} from '../save/store'
import {MAX_BACKUP_BYTES,readBackup} from '../save/backup'
import {buy,equip} from '../economy/base'

test('portable backup requires a complete current envelope and a matching snapshot',()=>{
  const p=fresh()
  buy(p,'v1');equip(p,'drive','v1')
  const text=encodeSave({profile:p})
  assert.deepEqual(readBackup(text)?.profile,p)
  const damaged=JSON.parse(text)
  damaged.payload=damaged.payload.replace('v1','s1')
  assert.equal(readBackup(JSON.stringify(damaged)),undefined)
  assert.equal(readBackup('not JSON'),undefined)
  assert.equal(readBackup(' '.repeat(MAX_BACKUP_BYTES)+text),undefined)
  assert.equal(readBackup(JSON.stringify({version:1,credits:300})),undefined)
  const data=JSON.parse(text)
  assert.equal(readBackup(JSON.stringify({...data,version:99})),undefined)
  p.active={seed:456,hull:'atlas',fit:{},hp:155,kits:1}
  assert.equal(readBackup(encodeSave({profile:p})),undefined)
})

test('a failed portable restore preserves both the old career and its primary copy',()=>{
  const kv=new Map<string,string>()
  let refuse=false
  const storage=new SaveStore({getItem:k=>kv.get(k)??null,setItem:(k,v)=>{
    if(refuse)throw Error('storage quota')
    kv.set(k,v)
  }})
  const s=new Session(storage)
  s.makeCareer()
  const old=s.profile
  const raw=kv.get(SAVE_KEY)
  const incoming=fresh()
  buy(incoming,'v1')
  assert.equal(s.restoreBackup({profile:incoming}),false)
  s.flow.goto('menu')
  refuse=true
  assert.equal(s.restoreBackup({profile:incoming}),false)
  assert.equal(s.profile,old)
  assert.equal(kv.get(SAVE_KEY),raw)
  refuse=false
  assert.ok(s.restoreBackup({profile:incoming}))
  assert.deepEqual(s.profile,incoming)
  assert.deepEqual(readBackup(kv.get(SAVE_KEY)!)?.profile,incoming)
})
