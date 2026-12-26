// Isolated screenshots only. These saved positions are fixtures, never used for progression acceptance.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {getBrowser,openGame,output,gpuInfo} from './browser.mjs'
import {SAVE_KEY, encodeSave} from '../src/save/store.ts'
import {fresh} from '../src/progression/profile.ts'
import {begin} from '../src/economy/base.ts'
import {Layout} from '../src/world/layout.ts'
import {Raid} from '../src/gameplay/raid.ts'
import {Navigation} from '../src/ai/navigation.ts'
import {chassis} from '../src/vehicle/drive.ts'
import {districtAt} from '../src/world/terrain.ts'
const layout=new Layout(),nav=new Navigation(layout.index)
const views=[
  ['foundry',0,80,0,'atlas',716042,'mill'],
  ['terminal',-296,155,90,'mason',716042,'yard'],
  ['energy',220,233,0,'bastion',716042,'power'],
  ['pine',-220,-173,-21,'courier',716042,'wood'],
  ['campus',220,-155,11,'atlas',716042,'lab'],
  ['village',0,-156,0,'courier',716042,'town'],
  ['river',0,-91,54,'mason',716042,'road'],
  ['gate',0,367,-138,'atlas',716042,'entry'],
  ['dome',213,-226,42,'bastion',2,'lab'],
  ['depot',-220,155,-70,'mason',3,'yard'],
  ['quarry',-520,-486,-29,'bastion',716042,'quarry'],
  ['array',520,-401,18,'courier',716042,'array'],
  ['breaker',-530,502,-135,'mason',716042,'breaker'],
  ['farm',520,563,-12,'atlas',716042,'farm'],
]
const browser=await getBrowser()
const report={version:browser.version(),fixture:true,views:[],passed:false}
try{
  const {page,errors,warnings}=await openGame(browser,1440,900)
  report.gpu=await gpuInfo(page)
  report.errors=errors
  report.warnings=warnings
  for(const [name,x,z,angle,hull,seed,zone] of views){
    if(process.env.VIEW&&!name.match(process.env.VIEW))continue
    const profile=fresh()
    if(!profile.unlocked.includes(hull))profile.unlocked.push(hull)
    profile.selected=hull
    const raid=new Raid(begin(profile,seed),layout,nav)
    Object.assign(raid.p,chassis({x,z},angle*Math.PI/180))
    assert.equal(layout.index.blocked(x,z,raid.p.stats.radius),false,'Blocked fixture '+name)
    assert.equal(districtAt(raid.p),zone,'Unexpected region '+name)
    const data=encodeSave({profile,snapshot:raid.snapshot()})
    await page.evaluate(([k,s])=>localStorage.setItem(k,s),[SAVE_KEY,data])
    await page.reload()
    await page.click('[data-act="continue"]')
    await page.waitForSelector('#clock:not(:empty)')
    await page.waitForTimeout(585)
    const actual=await page.locator('#zone').innerText()
    await page.screenshot({path:output+'/landmark-'+name+'.png'})
    await page.keyboard.press('Escape')
    await page.click('[data-act="save-exit"]')
    await page.locator('[data-act="continue"]').waitFor()
    report.views.push({name,actual,hull,seed,x,z,angle})
    console.log(name,actual,hull,seed)
  }
  assert.deepEqual(errors,[])
  report.passed=true
} catch(e){
  report.failure=e.stack
  console.error(e)
  process.exitCode=1
} finally{
  writeFileSync(output+'/landmarks.json',JSON.stringify(report,null,2))
  await browser.close()
}
