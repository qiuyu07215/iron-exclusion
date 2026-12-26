import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fresh} from '../progression/profile'
import {SAVE_KEY,BACKUP_KEY,SaveStore,encodeSave,decodeSave} from '../save/store'
import {begin,buy,equip} from '../economy/base'
import {put} from '../inventory/bag'
import {Raid} from '../gameplay/raid'
import {Layout} from '../world/layout'
import {idleAxes} from '../core/input'
import {STEP} from '../core/loop'
import {DEFAULTS} from '../config/settings'

class Memory {
  kv:Record<string,string>={}
  setItem(key:string,value:string){this.kv[key]=value}
  getItem(key:string){return this.kv[key]??null}
}
test('storage persists stock, vehicle, settings, owned and equipped modules',()=>{
  const p=fresh(),kv=new Memory(),s=new SaveStore(kv)
  put(p.stock,'gear',13);buy(p,'v1');equip(p,'drive','v1')
  assert.ok(s.write({profile:p}));s.setPrefs({...DEFAULTS,volume:17})
  const other=new SaveStore(kv)
  assert.deepEqual(other.read()?.profile,p)
  assert.equal(other.prefs().volume,17)
})
test('resumable JSON snapshot preserves active raid and deterministic continuation',()=>{
  const p=fresh(),layout=new Layout(),raid=new Raid(begin(p,116)!,layout)
  const input={...idleAxes(),throttle:1,fire:true}
  for(let i=0;i<130;i++)raid.step(input,STEP)
  const blob=encodeSave({profile:p,snapshot:raid.snapshot()})
  const data=decodeSave(blob)!
  assert.ok(data.profile.active)
  const loaded=Raid.restore(data.snapshot!,layout)
  for(let i=0;i<360;i++)for(const run of [raid,loaded])run.step(input,STEP)
  assert.deepEqual(loaded.snapshot(),raid.snapshot())
})
test('v1 dictionary and v2 profile migrate; invalid objects and future versions are refused',()=>{
  const v1=decodeSave(JSON.stringify({version:1,money:88,warehouse:{gear:6,foo:1}}))
  assert.equal(v1?.profile.credits,88)
  assert.deepEqual(v1?.profile.stock,[{id:'gear',qty:6}])
  const v2=decodeSave(JSON.stringify({version:2,profile:{credits:506,selected:'fake',xp:50,modules:['x','v1']}}))
  assert.equal(v2?.profile.selected,'atlas');assert.deepEqual(v2?.profile.modules,['v1'])
  assert.equal(decodeSave('{"garbled":0}'),undefined)
  const kv=new Memory()
  kv.setItem(SAVE_KEY,'{"version":10}')
  const store=new SaveStore(kv);assert.equal(store.read(),undefined)
  assert.equal(store.write({profile:fresh()}),false)
  assert.equal(kv.getItem(SAVE_KEY),'{"version":10}')
})
test('damaged primary uses last good backup, unavailable storage does not crash',()=>{
  const kv=new Memory(),s=new SaveStore(kv),p=fresh()
  p.credits=430;s.write({profile:p});p.credits=99;s.write({profile:p})
  assert.ok(kv.getItem(BACKUP_KEY))
  kv.setItem(SAVE_KEY,kv.getItem(SAVE_KEY)!.replace('99','90')+'~')
  const next=new SaveStore(kv)
  assert.equal(next.read()?.profile.credits,430)
  assert.equal(next.status,'backup')
  const denied=new SaveStore({getItem(){throw Error()},setItem(){throw Error()}})
  assert.equal(denied.read(),undefined)
  assert.equal(denied.write({profile:p}),false)
  assert.equal(denied.status,'unavailable')
})
