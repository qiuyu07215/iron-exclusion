// Bridge a real browser save through the headless simulation, then finish the hold in the browser.
import {register} from 'tsx/esm/api'
import assert from 'node:assert/strict'
register()
export async function approachExit(page){
  const {driveTo}=await import('./drive.mjs')
  const {Layout}=await import('../src/world/layout.ts')
  const {Raid}=await import('../src/gameplay/raid.ts')
  const {decodeSave,encodeSave,SAVE_KEY}=await import('../src/save/store.ts')
  await page.keyboard.press('Escape')
  await page.click('[data-act="save-exit"]')
  await page.waitForSelector('[data-act="continue"]')
  const data=decodeSave(await page.evaluate(k=>localStorage.getItem(k),SAVE_KEY))
  const r=Raid.restore(data.snapshot,new Layout())
  const target=r.spec.ports.find(p=>p.x===r.marker?.x&&p.z===r.marker.z)??r.nearest
  const start=r.meters
  driveTo(r,target,'approach')
  assert.ok(!r.result&&r.evac.current===target&&r.meters-start>550)
  console.log('Simulated approach',target.id,Math.round(r.meters-start),'m')
  data.snapshot=r.snapshot()
  await page.evaluate(([k,v])=>localStorage.setItem(k,v),[SAVE_KEY,encodeSave(data)])
  await page.reload()
  await page.click('[data-act="continue"]')
  await page.waitForSelector('.evacuating')
}
