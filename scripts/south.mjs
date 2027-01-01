// Actual deployments: keep both sightlines at spawn, then verify the nearby port is closed.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {WEATHER,WEATHER_NAME,PORTS,SPAWN} from '../src/config/map.ts'
import {DEFAULTS} from '../src/config/settings.ts'
import {INTRO_SEED,plan} from '../src/world/sortie.ts'
import {getBrowser,openGame,output,gpuInfo,gameUrl} from './browser.mjs'

const seeds={clear:INTRO_SEED,dust:1,rain:14,mist:5,night:25}
const south=PORTS.find(p=>p.id==='south')
const distance=Math.ceil(Math.hypot(south.x-SPAWN.x,south.z-SPAWN.z))
const browser=await getBrowser()
const report={sha256:createHash('sha256').update(readFileSync(new URL(gameUrl))).digest('hex'),
  browser:browser.version(),width:Number(process.env.WIDTH||1440),height:Number(process.env.HEIGHT||900),
  quality:Number(process.env.QUALITY??DEFAULTS.quality),views:[],passed:false}
try{
  const {page,errors,warnings}=await openGame(browser,report.width,report.height)
  Object.assign(report,{gpu:await gpuInfo(page),errors,warnings})
  const click=act=>page.click('[data-act="'+act+'"]')
  const text=selector=>page.locator(selector).innerText()
  if(report.quality!==DEFAULTS.quality){
    await click('settings')
    await page.click('[data-act="quality"][data-id="'+report.quality+'"]')
    await click('back')
  }
  await click('new')
  for(const weather of WEATHER){
    const seed=seeds[weather],spec=plan(seed)
    assert.equal(spec.weather,weather)
    assert.ok(!spec.ports.includes(south))
    await page.click('[data-act="tab"][data-id="deploy"]')
    await page.fill('#seed',String(seed))
    await page.keyboard.press('Enter')
    await click('launch')
    await page.waitForSelector('#clock:not(:empty)')
    assert.equal(await text('.mission-area small'),WEATHER_NAME[weather])
    assert.notEqual(await text('#port'),south.name)
    const shot=async view=>{
      await page.waitForTimeout(500)
      const bearing=await text('#bearing'),range=await text('#port-distance')
      assert.match(bearing,view==='entry'?/000°/:/180°/)
      assert.ok(parseInt(range)>distance*10)
      assert.equal(await page.locator('.evacuating').count(),0)
      const file=weather+'-'+view+'.jpg'
      await page.screenshot({path:output+'/'+file,quality:94})
      report.views.push({weather,seed,view,bearing,range,file})
    }
    await shot('entry')
    await page.keyboard.press('x')
    await shot('beacon')
    await page.keyboard.down('s')
    await page.waitForTimeout(4000)
    await page.keyboard.up('s')
    await page.keyboard.down('Space')
    await shot('closed')
    await page.keyboard.up('Space')
    await page.keyboard.press('Escape')
    await click('abort');await click('approve')
    console.log(weather,seed,'closed')
    await click('return-base')
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(warnings.filter(w=>/GL_ERROR|CONTEXT_LOST|shader error/i.test(w)),[])
  report.passed=true
}catch(e){
  report.failure=e.stack
  throw e
}finally{
  writeFileSync(output+'/south.json',JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
