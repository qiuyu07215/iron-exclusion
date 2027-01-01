// Deliberately seeded saves for cases that are difficult to reproduce by ordinary play.
import {openGame,getBrowser,output,gpuInfo} from './browser.mjs'
import {SAVE_KEY,encodeSave,BACKUP_KEY} from '../src/save/store.ts'
import {fresh} from '../src/progression/profile.ts'
import {begin} from '../src/economy/base.ts'
import {Raid} from '../src/gameplay/raid.ts'
import {Layout} from '../src/world/layout.ts'
import {Navigation} from '../src/ai/navigation.ts'
import {RUN} from '../src/config/rules.ts'
import {FIELD_MODULES} from '../src/config/vehicles.ts'
import {put} from '../src/inventory/bag.ts'
import {change} from '../src/ai/brain.ts'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await getBrowser()
const {page,errors,warnings}=await openGame(browser,1440,900)
const report={fixture:true,version:browser.version(),gpu:await gpuInfo(page),checks:[],errors,warnings,passed:false}
const l=new Layout(),nav=new Navigation(l.index)
const key=k=>page.keyboard.press(k)
const click=(act,id)=>page.locator('[data-act="'+act+'"]'+(id?'[data-id="'+id+'"]':'')).first().click({timeout:8000})
const show=s=>page.locator(s).first().waitFor({state:'visible',timeout:15000})
const snap=n=>page.screenshot({path:output+'/scenario-'+n+'.png'})
const saved=()=>page.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('iron-exclusion.career')).payload))
const start=async modify=>{
  if(await page.locator('#clock:not(:empty)').count()){
    if(!await page.locator('[data-act="save-exit"]').count())await key('Escape')
    await click('save-exit')
    await show('[data-act="continue"]')
  }
  const profile=fresh()
  const raid=new Raid(begin(profile,716042),l,nav)
  modify(raid)
  const payload=encodeSave({profile,snapshot:raid.snapshot()})
  await page.evaluate(([k,d])=>localStorage.setItem(k,d),[SAVE_KEY,payload])
  await page.reload()
  await click('continue')
  await show('#clock:not(:empty)')
}
function ok(msg){report.checks.push(msg);console.log(msg)}
try{
  await start(r=>{for(const m of FIELD_MODULES)put(r.bag,m.id,1)})
  await key('g');await show('.field-workshop')
  const before=await page.locator('[data-countdown]').innerText()
  await page.waitForTimeout(1250)
  assert.ok(await page.locator('[data-countdown]').innerText()<before)
  for(const m of FIELD_MODULES){
    await click('slot',m.slot)
    await click('equip',m.id)
  }
  assert.equal(await page.locator('.pair-label').count(),6)
  assert.match(await page.locator('.pair-hint').innerText(),/已联动/)
  await page.waitForTimeout(790)
  await snap('all-modules')
  const run=(await saved()).snapshot
  assert.equal(run.bag.length,0);assert.equal(run.pilot.stats.remoteReach,32)
  assert.equal(run.pilot.stats.waterShield,1.5);assert.equal(run.pilot.stats.breakScan,6)
  await key('g');await key('f')
  await page.waitForFunction(()=>document.getElementById('prompt').textContent.includes('远程搜查'))
  await page.waitForTimeout(510);await snap('remote-pickup')
  await key('e');await show('.loot-dialog')
  await key('g');await click('slot','cargo');await click('remove','cargo')
  await key('g')
  await page.waitForFunction(()=>!document.getElementById('modal').firstElementChild)
  assert.equal((await saved()).snapshot.bag[0].id,'magnet')
  ok('all six samples, three pair bonuses, remote search and out-of-range closure')
  await start(r=>{
    const b=r.combat.bots[0]
    Object.assign(b,{x:-4,z:301,home:{x:-4,z:301},wait:10})
    change(b,'sleep')
  })
  await page.waitForTimeout(480)
  await snap('sleep')
  await key('f');await page.waitForTimeout(380)
  assert.match(await page.locator('#echo-readout').innerText(),/物资 西南 30–60 m.*机械 北 0–30 m/)
  assert.equal(await page.locator('#notice').innerText().then(t=>t.includes('物资 西南')),false)
  await snap('reveal')
  await key('Escape')
  assert.equal((await saved()).snapshot.bots[0].state,'sleep')
  await click('back')
  await page.keyboard.down('w')
  await show('.interact')
  await key('e');await page.keyboard.up('w');await show('.loot-dialog')
  assert.equal((await saved()).snapshot.bots[0].state,'waking')
  await key('e')
  await page.waitForTimeout(710)
  await snap('awakening')
  await key('Escape')
  assert.equal((await saved()).snapshot.pilot.shield,48)
  ok('scan reports a bearing but leaves sleeper inert, opening a cache starts a visible delay')
  for(const keyName of ['g','m']){
    await start(r=>{r.elapsed=RUN.duration-4;put(r.bag,'bolt',1)})
    await key(keyName);await show('[data-countdown]')
    await show('.failure-report')
    const result=(await saved()).profile.last
    assert.equal(result.outcome,'timeout')
    assert.equal(result.time,RUN.duration)
    ok(keyName+' countdown ends the sortie while the panel is still open')
  }
  await show('.failure-report')
  const fail=(await saved()).profile
  assert.equal(fail.last.outcome,'timeout')
  assert.equal(fail.stock.length,0)
  ok('timeout settlement loses unextracted freight')
  const backup=encodeSave({profile:fail})
  await page.evaluate(([key,bk,good])=>{localStorage.setItem(key,'corrupt');localStorage.setItem(bk,good)},[SAVE_KEY,BACKUP_KEY,backup])
  await page.reload()
  await show('.store-state')
  assert.match(await page.locator('#notice').innerText(),/备份/)
  await click('continue');await show('.detail-car')
  ok('unreadable primary opens last good backup')
  // A deterministic first failure with one purchased drive.
  const repairProfile=fresh()
  repairProfile.modules=['v1']
  repairProfile.fit.atlas.drive='v1'
  const broken=new Raid(begin(repairProfile,0),l,nav)
  const damagedSave=encodeSave({profile:repairProfile,snapshot:broken.snapshot()})
  await page.evaluate(([k,d])=>localStorage.setItem(k,d),[SAVE_KEY,damagedSave])
  await page.reload()
  await click('continue');await show('#clock:not(:empty)')
  await key('Escape');await click('abort');await click('approve')
  await show('.failure-report')
  assert.match(await page.locator('.failure-report').innerText(),/涡流驱动 损坏/)
  assert.deepEqual((await saved()).profile.damaged,['v1'])
  await click('return-base');await click('tab','tune');await click('slot','drive')
  await show('[data-act="fix-module"]')
  await snap('repair')
  await click('fix-module','v1');await click('equip','v1')
  const fixed=(await saved()).profile
  assert.deepEqual(fixed.damaged,[])
  assert.equal(fixed.fit.atlas.drive,'v1')
  assert.equal(fixed.credits,repairProfile.credits-144)
  ok('damaged module is unavailable until paid repair, then can be installed again')
  const disabled=await openGame(browser,1024,768,'',()=>{
    Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Blocked in test','SecurityError')}})
  })
  assert.match(await disabled.page.locator('.store-state').innerText(),/仅本次会话/)
  await disabled.page.click('[data-act="new"]')
  await disabled.page.waitForSelector('.detail-car')
  await disabled.context.close()
  errors.push(...disabled.errors);warnings.push(...disabled.warnings)
  ok('unavailable storage still opens a playable temporary career')
  assert.deepEqual(errors,[])
  report.passed=true
}catch(e){
  report.failure=e.stack;console.error(e)
  console.error((await page.locator('body').innerText().catch(()=>'' )).slice(0,530))
  await snap('debug').catch(()=>{})
  process.exitCode=1
}finally{
  writeFileSync(output+'/scenarios.json',JSON.stringify(report,null,2))
  await browser.close()
}
