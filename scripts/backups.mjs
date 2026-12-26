// Import the browser's own file download in a second, isolated offline context.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {openGame,getBrowser,output,gpuInfo} from './browser.mjs'

const browser=await getBrowser()
const report={version:browser.version(),checks:[],errors:[],warnings:[],passed:false}
let current
const connect=async()=>{
  const site=await openGame(browser,1366,768)
  current=site
  return site.page
}
const saved=p=>p.evaluate(()=>localStorage.getItem('iron-exclusion.career'))
const click=(p,name,id)=>p.locator('[data-act="'+name+'"]'+(id?'[data-id="'+id+'"]':'')).first().click({timeout:9000})
const show=(p,selector)=>p.locator(selector).first().waitFor({state:'visible',timeout:12000})
const shot=async(p,name)=>{
  await p.waitForTimeout(300)
  await p.screenshot({path:output+'/backup-'+name+'.png'})
}
async function send(p,buffer){
  const request=p.waitForEvent('filechooser',{timeout:9000})
  await click(p,'import-backup')
  await (await request).setFiles({name:'Iron-Exclusion-v4.json',mimeType:'application/json',buffer})
}
async function download(p){
  const request=p.waitForEvent('download',{timeout:9000})
  await click(p,'export-backup')
  const dl=await request
  assert.match(dl.suggestedFilename(),/^Iron-Exclusion-v4-.+\.json$/)
  const stream=await dl.createReadStream(),chunks=[]
  for await(const chunk of stream)chunks.push(chunk)
  return Buffer.concat(chunks)
}
async function endContext(){
  if(!current)return
  report.errors.push(...current.errors)
  report.warnings.push(...current.warnings)
  await current.context.close()
  current=undefined
}
const check=msg=>{report.checks.push(msg);console.log(msg)}
try{
  const p=await connect()
  report.gpu=await gpuInfo(p)
  await click(p,'new')
  await click(p,'tab','shop');await click(p,'buy','v1')
  await click(p,'tab','tune');await click(p,'slot','drive');await click(p,'equip','v1')
  await click(p,'home');await click(p,'backups')
  const base=await download(p)
  assert.equal(JSON.parse(JSON.parse(base).payload).profile.fit.atlas.drive,'v1')
  await click(p,'back');await click(p,'continue')
  await click(p,'tab','deploy');await click(p,'launch');await show(p,'#clock:not(:empty)')
  await p.keyboard.down('w');await show(p,'.interact')
  await p.keyboard.up('w');await p.keyboard.press('e');await show(p,'.loot-dialog')
  await click(p,'take-all')
  await p.waitForFunction(()=>document.querySelector('#load')?.textContent?.startsWith('9 /'))
  await p.keyboard.press('Escape');await show(p,'.pause-dialog')
  await click(p,'save-exit')
  await click(p,'backups');await shot(p,'export')
  const archive=await download(p)
  const exported=JSON.parse(JSON.parse(archive).payload)
  assert.ok(exported.snapshot.bag.length>0)
  assert.equal(exported.snapshot.fit.drive,'v1')
  assert.deepEqual(JSON.parse(archive),JSON.parse(await saved(p)))
  report.bytes={base:base.length,suspended:archive.length}
  check('real downloads contain the base and suspended expedition including cargo and fitting')
  await endContext()
  const q=await connect()
  assert.equal(await saved(q),null)
  await click(q,'backups')
  assert.ok(await q.locator('[data-act=export-backup]').isDisabled())
  await send(q,base);await show(q,'.confirm-dialog')
  assert.equal(await saved(q),null)
  await click(q,'approve')
  const original=await saved(q)
  assert.equal(JSON.parse(JSON.parse(original).payload).profile.fit.atlas.drive,'v1')
  check('new browser profile imports the base only after confirmation')
  await click(q,'backups')
  await send(q,Buffer.from('broken'))
  await q.waitForFunction(()=>document.querySelector('#notice')?.textContent.includes('无法读取'))
  assert.equal(await saved(q),original)
  await send(q,Buffer.alloc(2*1024*1024+1))
  await q.waitForFunction(()=>document.querySelector('#notice')?.textContent.includes('超过'))
  assert.equal(await saved(q),original)
  await send(q,archive);await show(q,'.confirm-dialog')
  await shot(q,'confirm')
  assert.match(await q.locator('.confirm-dialog').innerText(),/716042/)
  await click(q,'back')
  assert.equal(await saved(q),original)
  check('broken, oversized and cancelled imports preserve the original file data')
  await send(q,archive);await show(q,'.confirm-dialog');await click(q,'approve')
  await q.reload()
  assert.match(await q.locator('.store-state').innerText(),/已保存局内/)
  const resumed=JSON.parse(JSON.parse(await saved(q)).payload)
  assert.deepEqual(resumed.snapshot.bag,exported.snapshot.bag)
  assert.deepEqual(resumed.snapshot.fit,exported.snapshot.fit)
  assert.equal(resumed.snapshot.elapsed,exported.snapshot.elapsed)
  assert.equal(resumed.snapshot.pilot.z,exported.snapshot.pilot.z)
  await click(q,'continue');await show(q,'#clock:not(:empty)')
  await q.keyboard.press('Tab')
  await show(q,'[data-from=bag][data-id=tag]')
  await shot(q,'resumed')
  check('reload and continue in the second context preserve time, position, modules and real cargo')
  await endContext()
  assert.deepEqual(report.errors,[])
  report.passed=true
}catch(e){
  report.failure=e.stack;console.error(e)
  if(current)await shot(current.page,'debug').catch(()=>{})
  process.exitCode=1
}finally{
  await endContext()
  writeFileSync(output+'/backups.json',JSON.stringify(report,null,2))
  await browser.close()
}
