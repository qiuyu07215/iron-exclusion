import {approachExit} from './remote-exit.mjs'
import {getBrowser,openGame,output,gpuInfo} from './browser.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const browser=await getBrowser()
const {page,errors,warnings}=await openGame(browser,1366,768)
const report={browser:browser.version(),gpu:await gpuInfo(page),steps:[],errors,warnings}
const step=(name,v={})=>{report.steps.push({name,...v});console.log(name,v)}
const act=(action,id)=>page.locator('[data-act="'+action+'"]'+(id?'[data-id="'+id+'"]':'')).first().click({timeout:16000})
const visible=(s,ms=12000)=>page.locator(s).first().waitFor({state:'visible',timeout:ms})
const key=k=>page.keyboard.press(k)
const snap=async name=>{await page.waitForTimeout(211);await page.screenshot({path:output+'/'+name+'.png'})}
const read=()=>page.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('iron-exclusion.career')).payload))
async function launch(seed){
  await act('tab','deploy')
  await page.fill('#seed',String(seed))
  await key('Enter')
  await act('launch')
  await visible('#clock:not(:empty)')
  await page.waitForTimeout(320)
}
async function travel(destination){
  await page.keyboard.down('w')
  if(destination==='wreck'){
    await page.waitForFunction(()=>document.querySelector('#prompt')?.textContent.includes('载具残骸'))
    await page.waitForTimeout(340)
  }else{
    await page.waitForFunction(()=>document.querySelector('#zone')?.textContent.includes('铸铁工区'))
    await page.waitForTimeout(3400)
  }
  await page.keyboard.up('w')
  await page.keyboard.down('Space');await page.waitForTimeout(1380);await page.keyboard.up('Space')
}
try{
  await act('new')
  await launch(716042)
  await travel('wreck')
  await page.waitForFunction(()=>parseInt(document.querySelector('#shield')?.textContent)<48,undefined,{timeout:26000})
  await snap('pve-contact')
  await key('f')
  await visible('#scan-key.active')
  await key('c')
  await page.mouse.down({button:'left'})
  await page.waitForTimeout(1240)
  await page.mouse.up({button:'left'})
  await key('r')
  await page.waitForFunction(()=>document.getElementById('energy-label')?.textContent.includes('充能'),undefined,{timeout:2200})
  await snap('pve-recharge')
  await key('Escape');await visible('.pause-dialog')
  const combat=(await read()).snapshot
  step('pulses and scan',{kills:combat.kills,scans:combat.scans,energy:combat.pilot.energy,hp:combat.pilot.hp,z:combat.pilot.z,enemy:combat.bots[0].state})
  assert.ok(combat.kills>=1&&combat.bots[0].state==='offline')
  assert.ok(combat.boxes.some(b=>b.kind==='salvage'&&b.bag.length))
  assert.ok(combat.pilot.shield<48&&combat.pilot.energy<108)
  await act('back')
  await page.waitForFunction(()=>document.getElementById('energy').textContent==='108')
  // Collect the actual dropped salvage and return down the road. Use simulated driving for the long return leg.
  await page.keyboard.down('w')
  await page.waitForFunction(()=>document.getElementById('prompt')?.textContent.includes('机械残件'),undefined,{timeout:6500})
  await key('e')
  await page.keyboard.up('w')
  await visible('.loot-dialog')
  await snap('pve-salvage')
  await key('e')
  await page.keyboard.down('Space')
  await page.waitForFunction(()=>parseInt(document.getElementById('speed').textContent)===0)
  await page.keyboard.up('Space')
  await approachExit(page)
  await visible('.success-report',11000)
  const success=(await read()).profile
  assert.equal(success.last.outcome,'extracted')
  assert.ok(success.stock.length>0&&success.last.kills>=1&&success.last.opened>=1)
  step('returned with the actual remains of a disabled machine',{cargo:success.stock,kills:success.last.kills,seconds:success.last.time})
  await snap('pve-success')
  await act('return-base')
  await launch(716042)
  await travel('mill')
  await snap('pve-foundry')
  await page.waitForFunction(()=>parseInt(document.querySelector('#hp')?.textContent)<=117,undefined,{timeout:100000})
  const damaged=await page.locator('#hp').innerText()
  await key('q')
  await page.waitForTimeout(250)
  const restored=await page.locator('#hp').innerText()
  assert.ok(parseInt(restored)>parseInt(damaged))
  step('repair used in field',{damaged,restored})
  await snap('pve-damaged')
  await visible('.failure-report',155000)
  const loss=(await read()).profile
  step('loss through hostile machine damage',{outcome:loss.last.outcome,seconds:loss.last.time,postRecovery:loss.hp.atlas})
  assert.equal(loss.last.outcome,'broken')
  assert.ok(loss.hp.atlas>0&&loss.hp.atlas<155)
  await snap('pve-defeat')
  await act('return-base')
  await act('tab','service')
  await act('repair')
  const serviced=(await read()).profile
  assert.equal(serviced.hp.atlas,155)
  assert.equal(loss.credits-serviced.credits,(155-loss.hp.atlas)*3)
  await snap('pve-service')
  await act('tab','garage');await act('vehicle','courier')
  await launch(9)
  assert.equal((await read()).snapshot.pilot.hull,'courier')
  step('successful repair and new deployment',{cost:loss.credits-serviced.credits,vehicle:'courier'})
  assert.deepEqual(errors,[])
  report.passed=true
}catch(e){
  await snap('combat-debug').catch(()=>{})
  console.error(e)
  console.error((await page.locator('body').innerText().catch(()=>'' )).slice(0,1200))
  report.failure=e.stack;report.passed=false;process.exitCode=1
}finally{
  writeFileSync(output+'/combat.json',JSON.stringify(report,null,2))
  await browser.close()
}
