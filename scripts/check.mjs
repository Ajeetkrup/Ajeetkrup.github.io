import { strict as assert } from 'node:assert'
import { readFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { chromium } from 'playwright-core'

const pdf = await readFile('assets/Ajeet-Kumar-Upadhyay-Resume.pdf')
const errors = []
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--enable-unsafe-swiftshader'] })
await mkdir('tmp', { recursive: true })
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf'
}
const server = createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
  const path = resolve('dist', name.endsWith('/') ? name + 'index.html' : name)
  try {
    assert.ok(path.startsWith(resolve('dist') + sep))
    const body = await readFile(path)
    res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const origin = 'http://127.0.0.1:' + server.address().port + '/'

async function open(file, width, height, webgl = true) {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width, height } })
  page.setDefaultTimeout(10000)
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.on('requestfailed', r => errors.push('Failed request ' + r.url().slice(0, 100)))
  page.on('request', r => {
    if (!webgl && /black-marble-2016|earth_atmos|earth_clouds/.test(r.url())) errors.push('3D texture requested without WebGL')
    if (/^https?:/.test(r.url()) && !r.url().startsWith(origin)) errors.push('Unexpected network request ' + r.url())
    if (file === 'portfolio-offline.html' && r.url().startsWith('file:') && !r.url().endsWith(file)) {
      errors.push('Unexpected offline dependency ' + r.url())
    }
  })
  await page.addInitScript(available => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText(text) { window.copiedEmail = text }
    } })
    if (!available) {
      const getContext = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type === 'webgl2' ? null : getContext.call(this, type, ...args)
      }
    }
  }, webgl)
  await page.goto(file === 'dist/index.html' ? origin : pathToFileURL(file).href)
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.locator('.stage.loaded').count(), 0)
  assert.ok(await page.evaluate(() => !performance.getEntriesByType('resource').some(r => /orbit\.js|black-marble|earth_atmos/.test(r.name))))
  return page
}

async function checkWidth(page) {
  const problems = await page.evaluate(() => {
    const elements = document.querySelectorAll('html, header, .intro, .actions, .profiles, .cardcopy, .project h3 a, .emailLine, .bio, .place, .socials, dialog[open]')
    return Array.from(elements).filter(el => el.scrollWidth > el.clientWidth + 1)
      .map(el => [el.tagName, el.className, el.scrollWidth, el.clientWidth])
  })
  assert.deepEqual(problems, [], 'Overflow at width ' + page.viewportSize().width + ' ' + JSON.stringify(problems))
}

async function checkDialog(page) {
  await checkWidth(page)
  assert.ok(await page.locator('dialog[open]').isVisible())
  assert.ok(await page.locator('dialog #panel-title').isVisible())
}

async function checkA11y(page) {
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run()
    return result.violations.map(({ id, nodes }) => [id, nodes.map(n => n.target)])
  })
  if (violations.length) errors.push(...violations)
}

async function checkContent(page) {
  assert.equal(await page.locator('.stage').count(), 1)
  assert.equal(await page.locator('#about .stage').count(), 1)
  assert.equal(await page.locator('.hero .terminal').count(), 1)
  assert.equal(await page.locator('.status').textContent(), 'Open to work')
  assert.equal((await page.locator('.intro [data-panel=resume]').textContent()).trim(), 'Resume')
  assert.equal((await page.locator('#experience [data-panel=resume]').textContent()).trim(), 'View Resume')
  for (const selector of ['#name', '.actions', '.bio', '.finishes', '.place time', 'footer .email', 'footer .socials']) {
    assert.ok(await page.locator(selector).isVisible(), selector + ' is visible')
  }
  assert.equal(await page.locator('footer .signal, footer .signoff, #contact [href="#top"]').count(), 0)
  assert.ok(await page.locator('footer > .contact-details').isVisible())
}

async function checkThemes(page) {
  const selected = () => page.locator('.finishes [aria-pressed=true]').getAttribute('data-finish')
  assert.equal(await selected(), 'paper')
  const artwork = new Set()
  for (const finish of ['violet', 'sunset', 'graphite', 'blue', 'paper']) {
    const swatch = page.locator('button[data-finish="' + finish + '"]')
    await swatch.focus()
    await page.keyboard.press('Enter')
    await page.waitForSelector('button[data-finish="' + finish + '"][aria-pressed=true]')
    assert.equal(await selected(), finish)
    artwork.add(await page.evaluate(async () => {
      const bg = getComputedStyle(document.querySelector('.terminal')).backgroundImage
      const img = new Image()
      img.src = bg.slice(5,-2)
      await img.decode()
      return getComputedStyle(document.querySelector('.terminal')).filter
    }))
    if (finish === 'graphite') {
      await page.reload()
      assert.equal(await selected(), finish)
      assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(16, 28, 32)')
    }
    await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
    await checkA11y(page)
  }
  assert.equal(artwork.size, 5)
}

async function checkScrolling(page) {
  const jump = top => page.evaluate(top => window.scrollTo({ top, behavior: 'instant' }), top)
  const work = await page.locator('#work').evaluate(section => section.offsetTop)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await jump(work * .32)
  await page.waitForFunction(() => Number(document.querySelector('.intro').style.opacity) < 1 &&
    document.querySelector('.intro').style.transform.startsWith('translateY(-'))
  assert.ok(await page.locator('.flight').evaluate(el => parseFloat(el.style.translate) > 0))
  const cover = page.locator('.art').first()
  await page.waitForFunction(() => Number(document.querySelector('.terminal').style.scale) > 1 &&
    Number(document.querySelector('.art').style.getPropertyValue('--zoom')) > 1)
  await jump(work + 120)
  await page.waitForFunction(() => document.querySelector('.art').style.getPropertyValue('--zoom') === '1')
  await jump(0)
  await page.waitForFunction(() => document.querySelector('.intro').style.opacity === '1')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForFunction(() => !document.querySelector('.intro').style.transform)
  await jump(work * .3)
  assert.equal(await page.locator('.intro').evaluate(el => el.style.transform), '')
  assert.equal(await cover.evaluate(el => el.style.getPropertyValue('--zoom')), '')
  assert.equal(await page.locator('.terminal').evaluate(el => el.style.scale), '')
  assert.equal(await page.locator('.flight').evaluate(el => el.style.translate), '')
  await jump(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await jump(work)
  for (const view of ['list', 'grid']) {
    await page.locator('[data-view="' + view + '"]').click()
    await page.waitForFunction(compact =>
      document.querySelector('.cards').classList.contains('list') === compact &&
      !document.querySelector('.project h3').style.viewTransitionName, view === 'list')
  }
  await page.locator('.project a').first().click()
  await page.waitForSelector('dialog[open] .project-intro')
  await page.waitForFunction(() => !document.querySelector('.cover').style.viewTransitionName)
  assert.equal(await page.locator('#panel-title').innerText(), 'AgentAirlock')
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#panel-title').innerText(), 'Spasht')
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('.project a').first().evaluate(el => el === document.activeElement))
  await jump(0)
  await page.locator('nav a[href="#experience"]').click()
  await page.waitForFunction(() => Math.abs(document.querySelector('#experience').getBoundingClientRect().top) < 2)
  await page.waitForSelector('nav a[href="#experience"][aria-current="location"]')
  assert.ok(await page.locator('#experience-heading').evaluate(h =>
    h.getBoundingClientRect().top >= document.querySelector('header').getBoundingClientRect().bottom))
  const firstJob = await page.locator('.timeline li').first().evaluate(el => el.getBoundingClientRect().top + scrollY)
  const trace = () => page.locator('.timeline li').first().evaluate(el => parseFloat(el.style.getPropertyValue('--traced')))
  await jump(firstJob)
  await page.waitForFunction(() => document.querySelector('.timeline li').style.getPropertyValue('--traced') === '1')
  assert.equal(await trace(), 1)
  await jump(firstJob - page.viewportSize().height * .55)
  await page.waitForFunction(() => {
    const progress = parseFloat(document.querySelector('.timeline li').style.getPropertyValue('--traced'))
    return progress > 0 && progress < 1
  })
  await jump(0)
  await page.locator('nav a[href="#about"]').click()
  await page.waitForFunction(() => {
    const top = document.querySelector('#about').getBoundingClientRect().top
    return Math.abs(top) < 2 || (top > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 1)
  })
  await jump(1e6)
  assert.ok(await page.locator('footer .socials').evaluate(el => {
    const bottomGap = innerHeight - el.closest('footer').querySelector('.finishes').getBoundingClientRect().bottom
    return bottomGap >= 0 && bottomGap <= 97
  }), 'Page ends just below the color settings')
  await checkContent(page)
  await page.locator('footer .copy').click()
  assert.equal(await page.locator('footer [role=status]').textContent(), 'Copied')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForFunction(() => !document.querySelector('.timeline li').style.getPropertyValue('--traced'))
  assert.equal(await page.locator('.ridge').evaluate(el => el.style.getPropertyValue('--climb')), '')
  assert.equal(await page.locator('.timeline .pending').count(), 0)
  await jump(0)
  await page.waitForSelector('#about .stage.loaded canvas')
}

try {
  for (const [file, width, height] of [['dist/index.html', 1440, 900], ['portfolio-offline.html', 390, 844]]) {
    const page = await open(file, width, height)
    await checkWidth(page)
    await checkThemes(page)
    assert.match(await page.locator('#name').textContent(), /Ajeet Kumar Upadhyay/)
    assert.equal(await page.locator('#work a[href^="https://github.com/Ajeetkrup/"]').count(), 6)
    assert.equal(await page.locator('.more, .worlds').count(), 0)
    assert.deepEqual(await page.locator('.timeline h3').allTextContents(), ['Febi.ai', 'InnovationM', 'Klimb.io'])
    await checkContent(page)
    console.log(file + ' · colors, saved preferences, content and lazy loading')
    await page.locator('.space').evaluate(el => el.scrollIntoView({ block: 'center' }))
    await page.waitForSelector('.stage.loaded')
    assert.ok(await page.locator('.playback').isHidden())
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.getByRole('button', { name: 'Pause globe' }).click()
    const globe = page.locator('.stage')
    const bounds = await globe.boundingBox()
    const beforeDrag = await globe.screenshot()
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
    await page.mouse.down()
    await page.mouse.move(bounds.x + bounds.width * .8, bounds.y + bounds.height / 2, { steps: 4 })
    await page.mouse.up()
    assert.ok(!beforeDrag.equals(await globe.screenshot()), 'Globe rotates with horizontal drag while paused')
    await page.getByRole('button', { name: 'Resume globe' }).click()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.evaluate(() => scrollTo(0, 0))
    await page.locator('.outline').focus()
    await page.keyboard.press('Enter')
    await checkDialog(page)
    assert.match(await page.locator('dialog p').textContent(), /open to work/)
    await page.locator('dialog .copy').click()
    assert.equal(await page.evaluate(() => window.copiedEmail), 'upadhyayajeet849@gmail.com')
    await page.keyboard.press('Escape')
    assert.ok(await page.locator('.outline').evaluate(el => el === document.activeElement))
    await page.locator('.intro [data-panel=resume]').click()
    await checkDialog(page)
    assert.equal((await page.locator('dialog [download]').textContent()).trim(), 'Download Resume')
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('dialog [download]').click()])
    assert.equal(download.suggestedFilename(), 'Ajeet-Kumar-Upadhyay-Resume.pdf')
    assert.ok((await readFile(await download.path())).equals(pdf))
    await page.locator('dialog[open] .close').click()
    console.log(file + ' · keyboard, contact and PDF')
    await page.locator('.actions .primary').click()
    await page.waitForURL(/#work$/)
    await page.getByRole('button', { name: 'List view' }).click()
    await checkWidth(page)
    await checkA11y(page)
    assert.equal(await page.locator('.art:visible').count(), 0)
    await page.locator('.project a').nth(1).click()
    await checkDialog(page)
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Grid view' }).click()
    assert.equal(await page.locator('.art:visible').count(), 6)
    const links = await page.locator('.project a').evaluateAll(items => items.map(a => [a.textContent, a.href]))
    assert.equal(links.length, 6)
    await page.locator('.project a').first().click()
    await checkA11y(page)
    for (const [name, href] of links) {
      await checkDialog(page)
      assert.equal(await page.locator('#panel-title').innerText(), name)
      assert.equal(await page.locator('.project-links .primary').getAttribute('href'), href)
      await page.locator('.next-project').click()
    }
    assert.equal(await page.locator('#panel-title').innerText(), links[0][0])
    await page.locator('.prev-project').click()
    assert.equal(await page.locator('#panel-title').innerText(), links.at(-1)[0])
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.locator('#panel-title').innerText(), links[0][0])
    await page.keyboard.press('Escape')
    await page.locator('header .brand').click()
    await page.waitForURL(/#top$/)
    await checkScrolling(page)
    const latest = 'My GPU recovered. My batch size didn’t.'
    const evaluation = 'How my model scored 93% and 41% on the same test'
    const training = 'My AI missed 924 phishing emails. Here’s what I learned.'
    const post = page.locator('.post:visible')
    assert.equal(await page.locator('.latest strong').innerText(), latest)
    await page.locator('.latest').click()
    await page.waitForURL(/(\/nischay-inference\/|#nischay-inference)$/)
    assert.equal(await post.locator('h1').innerText(), latest)
    assert.equal(await post.locator('img').count(), 2)
    const retry = post.locator('#retry')
    assert.equal(await retry.locator('[aria-pressed=true]').innerText(), '8')
    await retry.getByRole('button', { name: '64' }).click()
    assert.equal(await retry.locator('.split i').count(), 64)
    assert.equal(await retry.locator('.joined i').count(), 64)
    assert.equal(await retry.locator('output').innerText(), '64 branches would take 64 batches with the old limit and one batch with the fix.')
    await post.locator('figure button').click()
    await page.locator('.figure-detail[open]').waitFor()
    await page.keyboard.press('Escape')
    await post.locator('.post-title a').click()
    await page.locator('.feature a').filter({ hasText: evaluation }).click()
    await page.waitForURL(/(\/nischay-evaluation\/|#nischay-evaluation)$/)
    assert.equal(await post.locator('h1').innerText(), evaluation)
    assert.equal(await post.locator('img').count(), 2)
    const score = post.locator('#recount output')
    assert.equal(await score.innerText(), '58 / 88 passed · 22 gained · 74 answers changed')
    assert.equal(await post.locator('.squares .newpass').count(), 22)
    await post.getByRole('button', { name: 'Reset to original results' }).click()
    assert.equal(await score.innerText(), '36 / 88 passed · 0 gained · 0 answers changed')
    await post.getByRole('checkbox', { name: 'Final state' }).check()
    assert.equal(await score.innerText(), '43 / 88 passed · 7 gained · 14 answers changed')
    await post.locator('figure button').click()
    await page.locator('.figure-detail[open]').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('header nav').getByText('Blog', { exact: true }).click()
    await page.waitForURL(/(\/blog\/|#blog)$/)
    assert.deepEqual(await page.locator('.feature h2').allTextContents(), [latest, evaluation, training])
    await page.locator('.feature a').first().click()
    await page.waitForURL(/(\/nischay-inference\/|#nischay-inference)$/)
    await post.locator('.post-title a').click()
    await page.locator('.feature a').last().click()
    await page.waitForURL(/(\/nischay-1\/|#nischay-1)$/)
    assert.equal(await post.locator('h1').innerText(), training)
    assert.equal(await post.locator('img').count(), 4)
    await post.locator('figure button').first().click()
    await page.locator('.figure-detail[open]').waitFor()
    await page.keyboard.press('Escape')
    await post.locator('.post-title a').click()
    await page.locator('.feature a').first().waitFor()
    console.log(file + ' · blog navigation and diagrams')
    await page.close()
    console.log(file + ' · layouts, all project dialogs, accessibility, scrolling and motion preferences')
  }
  for (const route of ['blog/', 'blog/nischay-inference/', 'blog/nischay-evaluation/', 'blog/nischay-1/']) {
    const reading = await browser.newPage({ reducedMotion: 'reduce' })
    reading.on('pageerror', error => errors.push(error.message))
    reading.on('response', response => { if (!response.ok()) errors.push(response.url()) })
    await reading.goto(origin + route)
    await reading.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
    for (const width of [320, 390, 768, 1440]) {
      await reading.setViewportSize({ width, height: 850 })
      await checkWidth(reading)
      await checkA11y(reading)
    }
    for (const image of await reading.locator('main img').all()) {
      await image.scrollIntoViewIfNeeded()
      await image.evaluate(img => img.decode())
    }
    await reading.close()
  }
  const still = await open('dist/index.html', 768, 1024, false)
  const fallback = still.waitForResponse(r => r.url().endsWith('/orbit.js'))
  await still.locator('.space').scrollIntoViewIfNeeded()
  await fallback
  assert.equal(await still.locator('.stage.loaded').count(), 0)
  await checkContent(still)
  await still.evaluate(() => scrollTo(0, 0))
  for (const [width, height] of [[320, 640], [360, 740], [375, 812], [430, 932], [540, 800], [768, 1024], [820, 640], [1024, 768], [1081, 730], [1440, 900], [1920, 1080]]) {
    await still.setViewportSize({ width, height })
    await checkWidth(still)
    const poster = await still.evaluate(async () => {
      const stage = document.querySelector('.stage')
      const texture = getComputedStyle(stage, '::before').backgroundImage
      const image = new Image()
      image.src = texture.slice(5, -2)
      await image.decode()
      const earth = stage.getBoundingClientRect()
      const actions = document.querySelector('.actions').getBoundingClientRect()
      const space = document.querySelector('.space').getBoundingClientRect()
      const swatches = document.querySelector('.finishes').getBoundingClientRect()
      return { square: image.naturalHeight === image.naturalWidth, earth, actions, space, swatches }
    })
    assert.ok(poster.square)
    assert.ok(poster.earth.left > 0 && poster.earth.right <= width && poster.earth.bottom <= poster.space.bottom,
      'Full globe in About at ' + width)
    assert.ok(poster.actions.bottom < poster.swatches.top && poster.swatches.right <= width, 'Color choices fit at ' + width)
    assert.ok(poster.actions.bottom <= height, 'Actions in view at ' + width)
    if (width === 768) await still.screenshot({ path: 'tmp/tablet-fallback.png' })
  }
  await still.setViewportSize({ width: 320, height: 640 })
  await still.locator('.project a').nth(2).click()
  await checkDialog(still)
  await still.keyboard.press('Escape')
  await still.locator('.outline').click()
  await checkDialog(still)
  await still.close()
  const basic = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } })
  await basic.goto(origin)
  await checkWidth(basic)
  await basic.locator('nav a[href="#work"]').click()
  await basic.waitForURL(/#work$/)
  assert.equal(await basic.locator('.project a[href^="https://github.com/"]').count(), 6)
  assert.ok(await basic.locator('.intro a[href$=".pdf"]').isVisible())
  assert.ok(await basic.locator('footer a[href^="mailto:"]').isVisible())
  await basic.close()
  assert.deepEqual(errors, [])
  console.log('All checks passed, including WebGL fallback and widths from 320px to 1920px.')
} finally {
  server.close()
  await browser.close()
}
