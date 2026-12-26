import {openGame,getBrowser,output,gpuInfo} from './browser.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await getBrowser()
const {page,errors,warnings}=await openGame(browser,1440,900)
const report={version:browser.version(),gpu:await gpuInfo(page),errors,warnings,passed:false}
const click=(act,id)=>page.locator('[data-act="'+act+'"]'+(id?'[data-id="'+id+'"]':'')).first().click()
const key=k=>page.keyboard.press(k)
const snap=n=>page.screenshot({path:output+'/flight-'+n+'.png'})
const data=()=>page.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('iron-exclusion.career')).payload).snapshot)
const at=t=>page.waitForFunction(seconds=>{
  const parts=document.getElementById('clock')?.textContent.split(':')
  return parts&&12*60-Number(parts[0])*60-Number(parts[1])>=seconds
},t,{timeout:89000})
try{
  await click('new')
  await click('tab','deploy')
  await page.fill('#seed','46')
  await key('Enter');await click('launch')
  await page.waitForSelector('#clock:not(:empty)')
  report.pointerLock=await page.evaluate(()=>!!document.pointerLockElement)
  await at(53)
  assert.match(await page.locator('#notice').innerText(),/飞艇/)
  await at(61)
  await snap('carrier')
  await at(65)
  await snap('parachute')
  await key('Escape')
  await page.waitForSelector('.pause-dialog')
  const before=await data()
  assert.ok(before.airlift&&before.airlift.boxId===undefined)
  report.airborne=before.airlift
  await page.reload();await click('continue')
  await page.waitForSelector('#clock:not(:empty)')
  await at(71);await key('Escape')
  await page.waitForSelector('.pause-dialog')
  const after=await data()
  const {boxId,...flight}=after.airlift
  assert.deepEqual(flight,before.airlift)
  assert.equal(after.boxes.length,before.boxes.length+1)
  const crate=after.boxes[boxId]
  assert.equal(crate.kind,'rare');assert.ok(crate.bag.length>=3)
  assert.ok(['firefly','tide','magnet','dynamo','phase','echo'].includes(crate.bag[0].id))
  report.cache=crate
  await page.reload();await click('continue')
  await page.waitForSelector('#clock:not(:empty)');await at(73)
  await key('Escape');await page.waitForSelector('.pause-dialog')
  const stable=await data()
  assert.equal(stable.boxes.length,after.boxes.length)
  assert.equal(stable.airlift.boxId,boxId)
  assert.deepEqual(errors,[])
  report.passed=true
  console.log('Airship verified across two offline reloads',boxId,crate.bag)
}catch(e){
  console.error(e)
  report.failure=e.stack
  await snap('debug').catch(()=>{})
  process.exitCode=1
}finally{
  writeFileSync(output+'/airlift.json',JSON.stringify(report,null,2))
  await browser.close()
}
