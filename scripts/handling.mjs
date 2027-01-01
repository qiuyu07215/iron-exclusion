import {Layout} from '../src/world/layout.ts'
import {Raid} from '../src/gameplay/raid.ts'
import {fresh} from '../src/progression/profile.ts'
import {begin} from '../src/economy/base.ts'
import {encodeSave,SAVE_KEY} from '../src/save/store.ts'
import {chassis} from '../src/vehicle/drive.ts'
import {getBrowser,openGame,output} from './browser.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const browser=await getBrowser()
try{
  const {page,errors}=await openGame(browser,1280,800)
  const act=(name,id)=>page.locator('[data-act="'+name+'"]'+(id?'[data-id="'+id+'"]':'')).first().click()
  const shot=name=>page.screenshot({path:output+'/'+name+'.png'})
  const right={button:'right'}
  const zoom=async on=>{
    // Check the long scope ticks in actual rendered HUD pixels.
    await page.waitForFunction(on=>{
      const c=document.querySelector('#overlay')
      const data=c.getContext('2d').getImageData(c.width/2+43,c.height/2-3,42,6).data
      let pixels=0
      for(let i=3;i<data.length;i+=4)if(data[i]>120)pixels++
      return on?pixels>30:pixels<6
    },on,{timeout:4500})
    await page.waitForTimeout(380)
  }
  const pause=async()=>{
    await page.keyboard.press('Escape')
    await page.locator('.pause-dialog').waitFor()
    return page.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('iron-exclusion.career')).payload).snapshot)
  }
  await act('settings')
  await act('aim-mode','toggle')
  await page.waitForTimeout(350)
  await shot('aim-mode')
  await page.reload()
  await act('settings')
  assert.equal(await page.locator('[data-id="toggle"]').getAttribute('aria-pressed'),'true')
  await act('back')
  await act('new')
  await act('tab','deploy')
  await act('launch')
  await page.locator('#clock:not(:empty)').waitFor()
  await page.waitForTimeout(600)
  const bearing=await page.locator('#bearing').innerText()
  await page.keyboard.down('d')
  await page.waitForTimeout(680)
  await page.keyboard.up('d')
  await page.waitForTimeout(300)
  assert.equal(await page.locator('#bearing').innerText(),bearing)
  await shot('independent')
  await page.mouse.down(right);await page.mouse.up(right)
  await zoom(true)
  await shot('precision')
  await page.mouse.down(right);await page.mouse.up(right)
  await zoom(false)
  await page.mouse.down();await page.mouse.up()
  await page.waitForTimeout(380)
  const {pilot}=await pause()
  assert.ok(Math.abs(pilot.yaw)>.32&&Math.abs(pilot.upper)<.01)
  assert.equal(pilot.energy,99)
  await act('settings')
  await act('aim-mode','hold')
  await act('back')
  await act('back')
  await page.mouse.down(right)
  await zoom(true)
  await page.mouse.up(right)
  await zoom(false)
  await page.keyboard.press('c')
  await page.waitForTimeout(600)
  assert.notEqual(await page.locator('#bearing').innerText(),bearing)
  await page.mouse.down(right);await zoom(true)
  await pause()
  await page.mouse.up(right)
  await act('back')
  await zoom(false)
  // Isolate the tree check in a generated start pose. All movement is keyboard-driven.
  await pause()
  await act('save-exit')
  const layout=new Layout(),profile=fresh()
  const raid=new Raid(begin(profile,716042),layout)
  const tree=layout.props.find(p=>p.treeId!==undefined&&Math.abs(p.x-86.5)<1&&Math.abs(p.z-309.5)<1)
  Object.assign(raid.p,chassis({x:tree.x,z:tree.z+16}))
  const fixture=encodeSave({profile,snapshot:raid.snapshot()})
  await page.evaluate(([key,value])=>localStorage.setItem(key,value),[SAVE_KEY,fixture])
  await page.reload()
  await act('continue')
  await page.locator('#clock:not(:empty)').waitFor()
  await page.waitForTimeout(500)
  await shot('standing')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=54,undefined,{timeout:8000})
  await page.waitForTimeout(680)
  await page.keyboard.up('w')
  await page.waitForTimeout(210)
  await shot('timber')
  await page.waitForTimeout(900)
  await shot('cleared')
  const crossed=await pause()
  assert.ok(crossed.felled.includes(tree.treeId)&&crossed.pilot.z<tree.z)
  await act('save-exit')
  await act('continue')
  await page.locator('#clock:not(:empty)').waitFor()
  await page.keyboard.press('x')
  await page.waitForTimeout(620)
  await shot('reloaded')
  assert.ok((await pause()).felled.includes(tree.treeId))
  // Two damaged patrols in a line, one precision click through both.
  await act('save-exit')
  const pair=new Raid(raid.launch,layout)
  for(const [i,b] of pair.combat.bots.slice(0,2).entries()){
    const at={x:0,z:302-i*6}
    Object.assign(b,at,{home:at,kind:'patrol',state:'idle',hp:10,shield:0})
  }
  const lane=encodeSave({profile,snapshot:pair.snapshot()})
  await page.evaluate(([key,value])=>localStorage.setItem(key,value),[SAVE_KEY,lane])
  await page.reload()
  await act('continue')
  await page.locator('#clock:not(:empty)').waitFor()
  await page.mouse.down(right)
  // Lock moves the reticle off center. Verify precision via the second hit below.
  await page.waitForTimeout(510)
  await shot('lined-up')
  await page.mouse.down();await page.mouse.up()
  await page.waitForTimeout(310)
  await shot('pierce')
  await page.mouse.up(right)
  const fired=await pause()
  assert.equal(fired.kills,2)
  assert.equal(fired.pilot.energy,99)
  assert.deepEqual(errors,[])
  const report={passed:true,treeFixture:tree.treeId,pairKills:fired.kills,crossed:crossed.pilot.z,bearing,hull:pilot.yaw,turret:pilot.upper,energy:pilot.energy,errors}
  console.log(report)
  writeFileSync(output+'/handling.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
