import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { settings } from './build.mjs'

await build(settings)
await mkdir('tmp', { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--enable-unsafe-swiftshader'] })
async function exportGlobe() {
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
  const poster = await page.locator('.stage canvas').evaluate(canvas => canvas.toDataURL('image/webp', .96))
  await writeFile('assets/orbit.webp', Buffer.from(poster.split(',')[1], 'base64'))
  await page.close()
}

try {
  if (!process.argv.includes('--share-only')) await exportGlobe()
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
    main#top { padding-top: 0 }
    .hero { min-height: 100svh; padding-block: 0 }
    header, .actions, .profiles, .latest { display: none }
    .intro p { margin-bottom: 0 }
  ` })
  await preview.screenshot({ path: 'assets/preview.jpg', quality: 94 })
} finally {
  await browser.close()
}
