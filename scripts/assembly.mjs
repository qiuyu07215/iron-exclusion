import {approachExit} from './remote-exit.mjs'
import {openGame,getBrowser,output,gpuInfo} from './browser.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await getBrowser()
const {page,errors,warnings}=await openGame(browser,1440,900)
const snap=async(file,delay=510)=>{await page.waitForTimeout(delay);await page.screenshot({path:output+'/'+file+'.png'})}
const key=k=>page.keyboard.press(k)
const item=(act,id)=>page.locator('[data-act="'+act+'"]'+(id!==undefined?'[data-id="'+id+'"]':'')).first()
const click=(act,id)=>item(act,id).click({timeout:7800})
const visible=(selector,timeout=12000)=>page.locator(selector).first().waitFor({state:'visible',timeout})
const saved=()=>page.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('iron-exclusion.career')).payload))
const report={browser:browser.version(),gpu:await gpuInfo(page),checks:[],errors,warnings,passed:false}
function ok(label,stats={}){report.checks.push({label,...stats});console.log(label,stats)}
async function stop(){
  await page.keyboard.down('Space')
  await page.waitForFunction(()=>parseInt(document.getElementById('speed')?.textContent)===0)
  await page.keyboard.up('Space')
}
async function launch(){
  await click('tab','deploy')
  await page.fill('#seed','716042')
  await key('Enter')
  await click('launch')
  await visible('#clock:not(:empty)')
}
try{
  await click('new');await click('tab','tune')
  await visible('.assembly')
  await snap('assembly-overview',825)
  const base=(await saved()).profile
  for(const [slot,id] of Object.entries({drive:'tide',shell:'phase',cell:'dynamo',scan:'firefly',cargo:'magnet',pulse:'echo'})){
    await click('slot',slot);await click('preview',id)
    assert.equal(await item('preview',id).getAttribute('aria-pressed'),'true')
    assert.equal(await item('slot',slot).getAttribute('aria-pressed'),'true')
    assert.match(await page.locator('.component-caption').innerText(),/试装中/)
    assert.ok(await page.locator('.diff-table .success').count()>0)
    await snap('assembly-'+slot)
    await click('undo-preview')
  }
  assert.deepEqual((await saved()).profile,base)
  ok('six preview-only prototype swaps are non-mutating')
  await click('explode')
  await snap('assembly-assembled')
  const box=await page.locator('.component-view').boundingBox()
  const center={x:box.x+box.width/2,y:box.y+box.height/2}
  await page.mouse.move(center.x,center.y)
  await page.mouse.down()
  await page.mouse.move(center.x+188,center.y,{steps:18})
  await page.mouse.up()
  await snap('assembly-rotation')
  await click('recenter')
  await click('explode')
  await page.waitForTimeout(620)
  const before=await page.locator('.assembly-slot.active').getAttribute('data-id')
  let slot=before
  for(const t of [.235,.296,.68,.749,.582,.45,.5]){
    await page.mouse.click(center.x,box.y+t*box.height)
    slot=await page.locator('.assembly-slot.active').getAttribute('data-id')
    if(slot!==before)break
  }
  assert.notEqual(slot,before,'model picking')
  ok('real pointer picked a different 3D assembly',{before,slot})
  await click('tab','shop');await click('buy','v1')
  await click('tab','tune');await click('slot','drive')
  await click('equip','v1')
  assert.equal((await saved()).profile.fit.atlas.drive,'v1')
  await click('remove','drive')
  assert.deepEqual((await saved()).profile.fit.atlas,{})
  await launch()
  await page.keyboard.down('w')
  await page.waitForFunction(()=>document.getElementById('prompt')?.textContent.includes('载具残骸'),undefined,{timeout:13000})
  await page.keyboard.up('w')
  await stop()
  await key('e')
  await visible('[data-from="cache"][data-id="dynamo"]')
  await snap('assembly-discovery',190)
  await click('take-all')
  await key('Tab')
  await click('select-item','dynamo')
  await click('workshop')
  await visible('.field-workshop')
  await snap('assembly-field')
  await click('equip','dynamo')
  await click('slot','drive');await click('equip','v1')
  await key('g')
  await visible('.loot-dialog')
  assert.equal(await page.locator('[data-from="bag"][data-id="dynamo"]').count(),0)
  await key('Tab')
  await visible('#max-energy')
  assert.match(await page.locator('#max-energy').innerText(),/122/)
  const equipped=await saved()
  assert.deepEqual(equipped.snapshot.fit,{cell:'dynamo',drive:'v1'})
  assert.equal(equipped.snapshot.pilot.stats.speed,26)
  assert.equal(equipped.snapshot.pilot.stats.regenPerMeter,.25)
  assert.deepEqual(equipped.profile.fit.atlas,{})
  ok('found prototype + licensed module installed during live sortie',{fit:equipped.snapshot.fit})
  await page.reload()
  await click('continue');await visible('#clock:not(:empty)')
  await key('g')
  assert.deepEqual((await saved()).snapshot.fit,equipped.snapshot.fit)
  await click('slot','cell');await click('remove','cell')
  const unmounted=(await saved()).snapshot
  assert.equal(unmounted.bag.find(b=>b.id==='dynamo')?.qty,1)
  assert.equal(unmounted.pilot.stats.energy,108)
  await click('equip','dynamo')
  await key('g')
  await visible('#clock')
  await snap('assembly-raid',280)
  ok('refresh resumed fit; detach returned one prototype')
  await approachExit(page)
  await visible('.success-report')
  const win=(await saved()).profile
  assert.ok(win.modules.includes('dynamo'))
  assert.deepEqual(win.last.blueprints,['dynamo'])
  assert.deepEqual(win.fit.atlas,equipped.snapshot.fit)
  assert.equal(win.stock.find(b=>b.id==='dynamo')?.qty,1)
  await snap('assembly-unlock')
  await click('return-base');await click('tab','warehouse')
  await click('sell-all');await click('approve')
  assert.ok((await saved()).profile.modules.includes('dynamo'))
  ok('extracted with mounted prototype, unlocked blueprint and sold physical sample')
  await launch()
  await key('g')
  await click('slot','cell');await click('remove','cell')
  await key('g')
  await key('Escape');await visible('.pause-dialog')
  await click('abort');await click('approve')
  await visible('.failure-report')
  const loss=(await saved()).profile
  assert.deepEqual(loss.fit.atlas,Object.fromEntries(Object.entries(win.fit.atlas).filter(([,id])=>!loss.damaged.includes(id))))
  assert.ok(loss.modules.includes('dynamo'))
  ok('failed run restored pre-deployment selection')
  assert.deepEqual(errors,[])
  report.passed=true
}catch(e){
  console.error(e);report.failure=e.stack;process.exitCode=1
  console.log((await page.locator('body').innerText().catch(()=>'' )).slice(0,830))
  await snap('assembly-debug',100).catch(()=>{})
}finally{
  writeFileSync(output+'/assembly.json',JSON.stringify(report,null,2))
  await browser.close()
}
