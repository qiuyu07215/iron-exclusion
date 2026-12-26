import {openGame,getBrowser,output,gpuInfo} from './browser.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Instrument browser APIs from outside the shipped bundle. No game state or time is changed.
function audit(){
  const gl=WebGL2RenderingContext.prototype
  const counts={}
  for(const what of ['Buffer','Texture','Program','Framebuffer','Renderbuffer','VertexArray','Shader']){
    const create='create'+what,remove='delete'+what
    const add=gl[create],sub=gl[remove]
    const live=new WeakSet()
    counts[what]=0
    gl[create]=function(...args){const obj=add.apply(this,args);if(obj){live.add(obj);counts[what]++}return obj}
    gl[remove]=function(obj){if(obj&&live.delete(obj))counts[what]--;return sub.call(this,obj)}
  }
  globalThis.measure={counts,calls:0,frames:0,audio:0}
  const original=WebGL2RenderingContext.prototype.clear
  gl.clear=function(...args){globalThis.measure.frames++;return original.apply(this,args)}
  for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    const fn=gl[key]
    gl[key]=function(...args){globalThis.measure.calls++;return fn.apply(this,args)}
  }
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(...args){
    const result=connect.apply(this,args)
    if(args[0] instanceof AudioDestinationNode){
      const analyzer=this.context.createAnalyser()
      analyzer.fftSize=512
      connect.call(this,analyzer)
      const values=new Float32Array(analyzer.fftSize)
      setInterval(()=>{
        analyzer.getFloatTimeDomainData(values)
        const rms=Math.sqrt(values.reduce((n,v)=>n+v*v,0)/values.length)
        globalThis.measure.audio=Math.max(rms,globalThis.measure.audio)
      },90)
    }
    return result
  }
}
const browser=await getBrowser()
const w=Number(process.env.WIDTH||1280),h=Number(process.env.HEIGHT||720)
const {page,context,errors,warnings}=await openGame(browser,w,h,'',audit)
const cdp=await context.newCDPSession(page)
const report={gpu:await gpuInfo(page),version:browser.version(),viewport:[w,h],quality:Number(process.env.QUALITY??2),samples:[],errors,warnings}
const count=Number(process.env.ROUNDS||7)
const tests=[[716042,'晴朗'],[1,'扬尘'],[2,'静夜'],[5,'晨雾'],[3,'阵雨'],[716042,'晴朗'],[716042,'晴朗']]
const click=async(act,id)=>page.locator('[data-act="'+act+'"]'+(id!==undefined?'[data-id="'+id+'"]':'')).first().click()
const show=selector=>page.locator(selector).first().waitFor({state:'visible',timeout:20000})
const photo=name=>page.screenshot({path:output+'/'+name+'.png'})
async function memory(){
  await cdp.send('HeapProfiler.collectGarbage')
  const heap=await cdp.send('Runtime.getHeapUsage')
  const nodes=await cdp.send('Memory.getDOMCounters')
  const measure=await page.evaluate(()=>({gl:globalThis.measure.counts,audio:globalThis.measure.audio}))
  return {heapMB:+(heap.usedSize/1048576).toFixed(2),arraysMB:+(heap.backingStorageSize/1048576).toFixed(2),nodes:nodes.nodes,listeners:nodes.jsEventListeners,...measure}
}
async function frames(ms=2100){
  return page.evaluate(ms=>new Promise(resolve=>{
    const steps=[]
    const begin=performance.now()
    let prior=begin
    const calls=globalThis.measure.calls
    function tick(now){
      if(now>prior)steps.push(now-prior)
      prior=now
      if(now-begin>=ms){
        const samples=steps.slice(1).sort((a,b)=>a-b)
        const elapsed=samples.reduce((n,v)=>n+v,0)
        const q=f=>Math.round(samples[Math.floor(samples.length*f)]*100)/100
        resolve({samples:samples.length,meanFps:+(1000*samples.length/elapsed).toFixed(1),p50ms:q(.5),p95ms:q(.95),p99ms:q(.99),drawCalls:+((globalThis.measure.calls-calls)/steps.length).toFixed(1)})
      }else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }),ms)
}
async function menuCounts(){
  await show('.title-screen')
  await page.waitForTimeout(1150)
  return (await memory()).gl
}
try{
  if(process.env.QUALITY!==undefined){
    await click('settings');await click('quality',process.env.QUALITY);await click('back')
  }
  report.menuBefore=await menuCounts()
  await click('new')
  await show('.detail-car')
  for(let i=0;i<count;i++){
    const [seed,label]=tests[i%tests.length]
    await click('tab','deploy')
    await page.fill('#seed',String(seed));await page.keyboard.press('Enter')
    const start=Date.now()
    await click('launch')
    await show('#clock:not(:empty)')
    const loadMs=Date.now()-start
    await page.waitForTimeout(720)
    const actual=await page.locator('.mission-area small').innerText()
    assert.equal(actual,label)
    if(i<5)await photo('weather-'+seed)
    const raid=await memory(),framesAtSpawn=await frames()
    await page.keyboard.down('w')
    const driving=await frames(3300)
    await page.keyboard.up('w')
    await page.keyboard.press('Escape');await show('.pause-dialog')
    await click('abort');await click('approve');await show('.failure-report')
    await click('return-base');await show('.detail-car')
    await page.waitForTimeout(480)
    const garage=await memory()
    const sample={seed,label,loadMs,raid,garage,framesAtSpawn,driving}
    report.samples.push(sample)
    console.log(JSON.stringify(sample))
    writeFileSync(output+'/soak.json',JSON.stringify(report,null,2))
  }
  const first=report.samples[0],last=report.samples.at(-1)
  // Several world meshes are uploaded lazily as the vehicle moves. A garage
  // retains that terrain until the player leaves for the title screen. Compare
  // matching routes after warm-up as well as the fully released renderer.
  const baseline=count>tests.length?report.samples[count-tests.length-1]:first
  report.glComparison={from:report.samples.indexOf(baseline)+1,to:count}
  report.cacheGrowth=Object.fromEntries(Object.entries(last.garage.gl).map(([k,v])=>[k,v-first.garage.gl[k]]))
  await click('home')
  report.menuAfter=await menuCounts()
  assert.deepEqual(report.menuAfter,report.menuBefore,'All world GL objects must be released on return to title')
  const increase=last.garage.heapMB-first.garage.heapMB
  report.diff={heapMB:+increase.toFixed(2),nodes:last.garage.nodes-first.garage.nodes,arraysMB:+(last.garage.arraysMB-first.garage.arraysMB).toFixed(2)}
  assert.ok(increase<8,'retained JS heap growth: '+increase)
  assert.ok(last.garage.arraysMB-first.garage.arraysMB<7,'retained array buffer growth')
  for(const [name,n] of Object.entries(last.garage.gl))assert.ok(n<=baseline.garage.gl[name]+4,name+' growth')
  assert.ok(last.garage.nodes-first.garage.nodes<45,'DOM node growth')
  assert.ok(last.garage.audio>0,'no audio detected')
  assert.deepEqual(errors,[])
  report.passed=true
}catch(e){
  console.error(e);report.failure=e.stack;report.passed=false;process.exitCode=1
  await photo('soak-debug').catch(()=>{})
}finally{
  writeFileSync(output+'/soak.json',JSON.stringify(report,null,2))
  console.log('result',report.passed,report.diff,errors.length,warnings.length)
  await browser.close()
}
