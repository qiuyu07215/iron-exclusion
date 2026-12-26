import { chromium } from 'playwright-core'
import { existsSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

export async function getBrowser(extra = {}) {
  const executablePath = [
    process.env.BROWSER_PATH,
    String.raw`C:\Program Files\Google\Chrome\Application\chrome.exe`,
    String.raw`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`,
    '/usr/bin/google-chrome','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].find(p => p && existsSync(p))
  const args = [ '--disable-background-timer-throttling','--enable-unsafe-swiftshader','--disable-backgrounding-occluded-windows','--disable-component-update' ]
  if (process.env.SOFTWARE_GL) args.push('--use-angle=swiftshader')
  return chromium.launch({ headless: true, executablePath, args, ...extra })
}
export const gameUrl = pathToFileURL(resolve('dist/index.html')).href
export const output = process.env.ARTIFACTS || 'artifacts'
mkdirSync(output, { recursive:true })
export async function openGame(browser, width = 1440, height = 900, search = '', probe) {
  const context = await browser.newContext({ viewport:{width,height}, locale:'zh-CN', offline:true })
  if (probe) await context.addInitScript(probe)
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  const errors = [], warnings = []
  page.on('pageerror', e=>{ errors.push(e.stack || e.message); console.error(e) })
  page.on('console', msg=>{
    if (msg.type()==='error') {errors.push(msg.text());console.error(msg.text())}
    if (msg.type()==='warning') warnings.push(msg.text())
  })
  page.on('requestfailed', r=>errors.push(r.url()+' '+r.failure()?.errorText))
  page.on('request', r=>{if(/^https?:/.test(r.url())) errors.push('remote '+r.url())})
  await page.goto(gameUrl + search)
  return {page, context, errors, warnings}
}

export async function gpuInfo(page) {
  return page.evaluate(()=>{
    const gl = document.getElementById('world').getContext('webgl2')
    if (!gl) return 'no WebGL2'
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  })
}
