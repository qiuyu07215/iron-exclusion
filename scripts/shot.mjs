import { getBrowser,openGame,output,gpuInfo } from './browser.mjs'
const browser=await getBrowser()
try{
  const [name='view',w='1440',h='900',search='']=process.argv.slice(2)
  const {page,errors,warnings}=await openGame(browser,Number(w),Number(h),search)
  await page.waitForTimeout(1400)
  console.log('GPU',await gpuInfo(page), 'state', await page.locator('body').innerText().then(s=>s.slice(0,300)))
  await page.screenshot({path:output+'/'+name+'.png'})
  console.log('errors',errors.length,'warnings',warnings.slice(0,5))
  if(errors.length)process.exitCode=1
}finally{await browser.close()}
