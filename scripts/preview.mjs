import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { settings } from './build.mjs'

await build(settings)
await mkdir('tmp', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 2400, height: 1500 }, deviceScaleFactor: 1.5 })
  page.on('pageerror', console.error)
  page.on('console', m => { if (m.type() === 'error') console.error(m.text()) })
  await page.addInitScript(() => {
    // Preserve only the export frame. Live visitors use the default swap chain.
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, options) {
      return original.call(this, kind, kind === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options)
    }
  })
  await page.goto(pathToFileURL('index.html').href)
  await page.locator('.space').scrollIntoViewIfNeeded()
  await page.waitForSelector('.stage.loaded', { timeout: 12000 })
  const [poster, stars] = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 2400
    canvas.height = 1680
    const ctx = canvas.getContext('2d')
    let seed = 99
    function random() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 4294967296
    }
    for (let i = 0; i < 1760; i++) {
      const x = random() * canvas.width
      const y = random() * canvas.height
      const weight = random() ** 8
      const r = .68 + 1.28 * weight
      ctx.fillStyle = 'rgba(190, 214, 255,' + (.16 + .38 * random() + weight * .54) + ')'
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      if (weight > .975) {
        const light = ctx.createRadialGradient(x, y, 0, x, y, 9)
        light.addColorStop(0, 'rgba(143,190,255,.34)')
        light.addColorStop(1, 'rgba(143,190,255,0)')
        ctx.fillStyle = light
        ctx.fillRect(x-12, y-12, 24, 24)
      }
    }
    return [document.querySelector('.stage canvas').toDataURL('image/webp', .90), canvas.toDataURL('image/webp', .85)]
  })
  for (const [url, file] of [[poster,'orbit.webp'], [stars,'stars.webp']]) {
    await writeFile('assets/' + file, Buffer.from(url.split(',')[1], 'base64'))
  }
  await page.close()
  const preview = await browser.newPage({ reducedMotion: 'reduce' })
  preview.on('pageerror', console.error)
  await preview.goto(pathToFileURL('index.html').href)

  await preview.evaluate(() => document.fonts.ready)
  for (const [width, height] of [[1440, 900], [390, 844], [768, 1024], [320, 640], [1024, 768], [1280, 720], [1200, 630]]) {
    await preview.setViewportSize({ width, height })
    await preview.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    await preview.screenshot({ path: 'tmp/near-' + width + '.png' })
    if (width === 1440 || width === 390) {
      await preview.screenshot({ path: 'tmp/near-page-' + width + '.png', fullPage: true })
      await preview.locator('.outline').click()
      await preview.screenshot({ path: 'tmp/near-contact-' + width + '.png' })
      await preview.keyboard.press('Escape')
      await preview.locator('.project a').first().click()
      await preview.screenshot({ path: 'tmp/near-project-' + width + '.png' })
      await preview.keyboard.press('Escape')
      await preview.evaluate(() => scrollTo(0, 0))
    }
  }
  await preview.addStyleTag({ content: `
    .hero { min-height: 100svh;  padding-block: 0 }
    header, .actions, .profiles, .latest { display: none }
    .intro p { margin-bottom: 0 }
  ` })
  await preview.screenshot({ path: 'assets/preview.jpg', quality: 94 })
} finally {
  await browser.close()
}
