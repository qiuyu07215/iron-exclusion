import {openGame,getBrowser,output} from './browser.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

function trace(){
  // Track numbers and allocated sizes, never retain the affected GL objects.
  const gl=WebGL2RenderingContext.prototype
  const ids=new WeakMap(),live=new Map()
  let next=0,active=0
  for(const kind of ['Buffer','Program','Texture','VertexArray','Framebuffer','Renderbuffer']){
    const create=gl['create'+kind],del=gl['delete'+kind]
    gl['create'+kind]=function(...args){
      const obj=create.apply(this,args)
      if(obj){
        const id=++next
        ids.set(obj,id);live.set(id,{id,kind,dimension:'',stack:kind==='Texture'?(new Error()).stack.split('\n').slice(2,6).map(s=>s.replace(/file:.*index\.html:/,'at ')):undefined})
      }
      return obj
    }
    gl['delete'+kind]=function(obj){live.delete(ids.get(obj));return del.call(this,obj)}
  }
  const attach=gl.attachShader
  gl.attachShader=function(program,shader){
    const t=live.get(ids.get(program))
    if(t){
      const code=this.getShaderSource(shader)||''
      t.name=code.match(/#define SHADER_TYPE (\w+)/)?.[1]
      t.options=code.split('\n').filter(s=>/^#define (USE_INSTANCING|USE_MAP|USE_NORMALMAP|USE_INSTANCING_COLOR|NUM_DIR_LIGHTS|NUM_SPOT_LIGHTS|USE_COLOR|NUM_HEMI_LIGHTS)/.test(s)).join(', ')
    }
    return attach.apply(this,arguments)
  }
  const bind=gl.bindTexture
  gl.bindTexture=function(target,tex){active=ids.get(tex);return bind.call(this,target,tex)}
  for(const name of ['texStorage2D','texImage2D']){
    const f=gl[name]
    gl[name]=function(...args){
      const record=live.get(active)
      if(record)record.dimension=args[3]+'x'+args[4]+' '+args[2]+' '+name
      return f.apply(this,args)
    }
  }
  globalThis.resourceSnapshot=()=>{
    const counts={}
    const textures=[]
    for(const item of live.values()){
      counts[item.kind]=(counts[item.kind]||0)+1
      if(item.kind==='Texture')textures.push(item)
    }
    return {counts,textures,programs:[...live.values()].filter(t=>t.kind==='Program')}
  }
}
const browser=await getBrowser()
const {page,errors,warnings}=await openGame(browser,1280,720,'',trace)
const report={version:browser.version(),errors,warnings,measurements:[],passed:false}
const click=(act,id)=>page.locator('[data-act="'+act+'"]'+(id?'[data-id="'+id+'"]':'')).first().click()
async function sample(label){
  // Wait for the first animated scene to actually draw more than one frame after shader compilation.
  await page.evaluate(()=>new Promise(resolve=>{
    let ticks=0
    const next=()=>++ticks>9?resolve():requestAnimationFrame(next)
    requestAnimationFrame(next)
  }))
  await page.waitForTimeout(label==='menu'?750:160)
  const {counts,textures,programs}=await page.evaluate(()=>globalThis.resourceSnapshot())
  report.measurements.push({label,counts,textures,programs})
  console.log(label,JSON.stringify(counts))
  if(label==='menu')console.log('resident shaders',programs.reduce((a,p)=>{a[p.name]=(a[p.name]||0)+1;return a},{}))
  return counts
}
try{
  const first=await sample('menu')
  const menus=[]
  for(let n=0;n<2;n++){
    await click(n?'continue':'new')
    await sample('garage')
    await click('tab','tune')
    for(const [slot,id] of Object.entries({drive:'tide',shell:'phase',cell:'dynamo',scan:'firefly',cargo:'magnet',pulse:'echo'})){
      await click('slot',slot);await click('preview',id)
      await page.waitForTimeout(96)
    }
    await sample('workbench')
    let firstRaid=true
    for(const seed of [716042,716042,2,3,1,5,716042]){
      await click('tab','deploy')
      await page.fill('#seed',String(seed));await page.keyboard.press('Enter')
      await click('launch')
      await page.waitForSelector('#clock:not(:empty)')
      if(firstRaid){
        await page.keyboard.press('g')
        await page.waitForSelector('.field-workshop')
        await sample('field')
        await page.keyboard.press('g')
        firstRaid=false
      }
      await sample('raid '+seed)
      await page.keyboard.press('Escape')
      await click('abort');await click('approve');await click('return-base')
      await sample('garage')
    }
    await click('home')
    menus.push(await sample('menu'))
  }
  assert.deepEqual(menus[1],menus[0],'Resource counts after a second weather cycle')
  assert.deepEqual(menus[0],first,'Menu resources after world cache disposal')
  assert.deepEqual(errors,[])
  report.passed=true
} catch(e){console.error(e);report.failure=e.stack;process.exitCode=1}
finally{
  writeFileSync(output+'/resources.json',JSON.stringify(report,null,2))
  await browser.close()
}
