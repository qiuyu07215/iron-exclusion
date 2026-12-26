import {getBrowser,openGame,gpuInfo,output} from './browser.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await getBrowser(),{page,errors,warnings}=await openGame(browser,1366,768)
const dims=[[800,600],[960,540],[1024,768],[1280,720],[1920,1080],[2560,1080],[1366,768]]
const report={version:browser.version(),gpu:await gpuInfo(page),dims,screens:[],issues:[],errors,warnings,passed:false}
const key=k=>page.keyboard.press(k)
const click=(a,id)=>page.locator('[data-act="'+a+'"]'+(id?'[data-id="'+id+'"]':'')).first().click({timeout:12500})
const snap=(name,w)=>page.screenshot({path:output+'/layout-'+name+'-'+w+'.png'})
async function check(name,selectors,overlaps=[]){
  const rows=[]
  for(const [w,h] of dims){
    await page.setViewportSize({width:w,height:h})
    await page.waitForTimeout(name==='tune'||name==='workshop'?400:246)
    const data=await page.evaluate(({selectors,overlaps})=>{
      const issues=[],rect=s=>document.querySelector(s)?.getBoundingClientRect()
      const viewport={x:innerWidth,y:innerHeight}
      for(const s of selectors){
        const el=document.querySelector(s),r=rect(s)
        if(!el||!r.width||!r.height){issues.push('missing '+s);continue}
        const off=r.x< -1||r.right>innerWidth+1
        if(off)issues.push('horizontal clip '+s+' '+Math.round(r.x)+'..'+Math.round(r.right))
        if(r.y< -1||r.bottom>innerHeight+1){
          let a=el.parentElement
          while(a&&!(a.scrollHeight>a.clientHeight&&['auto','scroll'].includes(getComputedStyle(a).overflowY)))a=a.parentElement
          if(!a)issues.push('vertical clip '+s+' '+Math.round(r.y)+'..'+Math.round(r.bottom))
        }
      }
      for(const [a,b] of overlaps){
        const l=rect(a),r=rect(b)
        if(l&&r&&Math.min(l.right,r.right)-Math.max(l.x,r.x)>3&&Math.min(l.bottom,r.bottom)-Math.max(l.y,r.y)>3)issues.push('overlap '+a+' '+b)
      }
      const dialogs=[...document.querySelectorAll('.dialog,.assembly,.base-content,.map-notes')].map(d=>({
        node:d.className,scrollX:d.scrollWidth-d.clientWidth,scrollY:d.scrollHeight-d.clientHeight
      }))
      for(const d of dialogs)if(d.scrollX>4)issues.push('overflow '+d.node+' by '+d.scrollX)
      return {viewport,issues,dialogs}
    },{selectors,overlaps})
    rows.push(data)
    if(data.issues.length){
      console.log(name,w,data.issues)
      report.issues.push({name,w,issues:data.issues})
    }
    if(data.issues.length||w===800||w===1366||w===1920&&['menu','tune','hud'].includes(name))await snap(name,w)
  }
  report.screens.push({name,rows})
}
try{
  await check('menu',['.title-screen','.menu-list','.showcase-id','.title-bottom','h1'],[['.menu-list','.title-bottom'],['.menu-list','h1'],['.title-bottom','.showcase-id']])
  await click('backups')
  await check('backups',['.backup-dialog','.backup-info','[data-act="export-backup"]','[data-act="import-backup"]'])
  await click('back')
  await click('new')
  await check('garage',['.base-screen','.detail-car','.fittings','[data-act="tab"][data-id="deploy"]'])
  await click('tab','tune')
  await click('slot','pulse');await click('preview','echo')
  await check('tune',['.assembly-left','.assembly-right','.component-caption','.pair-hint','#selected-anchor'],[['.assembly-right','.assembly-left']])
  await click('tab','tasks')
  await check('tasks',['.base-screen','.task-name','.rewards'])
  await click('tab','deploy')
  await check('brief',['.deployment','.deploy-info','.briefing','#seed','#brief-map'],[['.deploy-info','.deploy-map']])
  await click('launch')
  await page.waitForSelector('#clock:not(:empty)')
  await check('hud',['#hp','#shield','#clock','#energy','.mission-block','.map-block','.cargo-strip'],[['.left-hud','.cargo-strip'],['.right-hud','.cargo-strip'],['.map-block','.mission-block'],['.map-block','.right-hud']])
  await key('g');await click('slot','drive');await click('preview','tide')
  await check('workshop',['.assembly-left','.assembly-right','.pair-hint','.field-workshop footer','#selected-anchor'])
  await key('g');await key('m');await click('district-marker','array')
  await check('map',['#region','.region-info','.exit-actions','.map-actions','.visited-list'],[['#region','.map-notes'],['.signal-card','.visited-list']])
  await key('m');await key('Tab')
  await check('inventory',['.loot-dialog','.empty-drop','.inspect','.stash-foot','[data-list=bag]'])
  await key('Tab');await key('Escape')
  await click('abort');await click('approve')
  await check('failure',['.failure-report','.report-heading','.stats-row','[data-act="return-base"]'])
  assert.deepEqual(errors,[])
  assert.deepEqual(report.issues,[])
  report.passed=true
  console.log('Checked',report.screens.length*dims.length,'viewport states')
}catch(e){
  process.exitCode=1;report.failure=e.stack;console.error(String(e).slice(0,340))
}finally{
  writeFileSync(output+'/layouts.json',JSON.stringify(report,null,2))
  await browser.close()
}
