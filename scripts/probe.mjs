import { getBrowser,openGame,gpuInfo } from './browser.mjs'
const browser = await getBrowser()
try {
  const {page,warnings,errors} = await openGame(browser)
  console.log(browser.version(),await page.title(),await gpuInfo(page),errors,warnings)
} finally { await browser.close() }
