import { browser, local } from './browser.mjs'
import { compile } from './build.mjs'
import { writeFile } from 'node:fs/promises'

await compile()
const session = await browser()
try {
  const page = await session.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
  page.on('pageerror', console.error)
  page.on('console', m => { if (m.type() === 'error') console.log(m.text()) })
  await page.goto(local('index.html'))
  await page.evaluate(() => document.fonts.ready)
  await page.waitForSelector('.model canvas', { timeout: 5000 })
  // Capture the drawn frame within the same task, before the GPU buffer is discarded.
  const poster = await page.evaluate(() => {
    const surface = document.querySelector('.model canvas')
    const model = document.querySelector('.model')
    for (const key of ['ArrowRight', 'ArrowLeft']) model.dispatchEvent(new KeyboardEvent('keydown', { key }))
    const output = document.createElement('canvas')
    const size = 900
    output.width = output.height = size
    const ctx = output.getContext('2d')
    ctx.fillStyle = getComputedStyle(document.querySelector('.about')).backgroundColor
    ctx.fillRect(0, 0, size, size)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(surface, 0, 0, size, size)
    return output.toDataURL('image/webp', .86).split(',')[1]
  })
  await writeFile('assets/orbit.webp', Buffer.from(poster, 'base64'))
  await page.screenshot({ path: 'tmp/home.png' })
  await page.setViewportSize({ width: 1200, height: 630 })
  await page.addStyleTag({ content: '.mast,.actions,.summary{display:none}.hero{min-height:100svh;--center:36%}h1{font-size:108px}.role{font-size:22px}' })
  await page.screenshot({ path: 'assets/preview.jpg', quality: 94 })
  for (const [width, height] of [[390,844], [1366,768], [768,1024], [320,640], [1440,900]]) {
    await page.setViewportSize({ width, height })
    await page.reload()
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: 'tmp/page-' + width + '.png', fullPage: width === 1440 || width === 390 })
  }
} finally {
  await session.close()
}
