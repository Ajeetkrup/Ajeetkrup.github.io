import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { context } from 'esbuild'
import { browser, local } from './browser.mjs'

const session = await browser()
const server = await context({ entryPoints: [], logLevel: 'silent' })
const { port } = await server.serve({ servedir: 'dist', host: '127.0.0.1' })
const url = 'http://127.0.0.1:' + port + '/'
const issues = []

async function pageFor(location, options = {}, noGPU = false) {
  const page = await session.newPage({
    viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', ...options
  })
  page.setDefaultTimeout(6000)
  page.on('pageerror', err => issues.push(err.message))
  page.on('console', m => { if (m.type() === 'error') issues.push(m.text()) })
  page.on('requestfailed', r => issues.push('Request failed ' + r.url().slice(0, 80)))
  await page.addInitScript(fallback => {
    if (fallback) {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return type.startsWith('webgl') ? null : get.call(this, type, ...args)
      }
    }
    // Check copy behavior without touching the machine's real clipboard.
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async text => { window.copied = text }
    } })
  }, noGPU)
  await page.goto(location)
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.evaluate(() => document.fonts.check('550 16px Manrope') && document.fonts.check('440 72px Newsreader')), true)
  return page
}

async function audit(page) {
  await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' })
  const report = await page.evaluate(async () => {
    const { violations } = await axe.run(document, { runOnly: {
      type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
    } })
    return violations.map(v => [v.id, v.nodes.map(n => [n.target, n.failureSummary])])
  })
  issues.push(...report)
}

async function layout(page, width, height) {
  await page.setViewportSize({ width, height })
  const errors = await page.evaluate(() => {
    const problems = []
    const bounds = selector => document.querySelector(selector).getBoundingClientRect()
    const field = bounds('.model canvas')
    if (field.width < 200 || Math.abs(field.width - field.height) > 1) problems.push('sculpture size')
    if (field.bottom > bounds('.sculpture-tools').top + 1) problems.push('controls overlap')
    const title = bounds('h1')
    if (title.height > parseFloat(getComputedStyle(document.querySelector('h1')).fontSize) * 2.1) problems.push('name wrap')
    const actions = bounds('.actions'), nav = bounds('nav')
    if (scrollY === 0) {
      if (bounds('.mast').bottom > bounds('.intro').top) problems.push('header overlaps intro')
      if (innerWidth > 760 && nav.bottom > bounds('.intro').top) problems.push('nav overlaps intro')
      if (innerWidth <= 760 && actions.bottom > nav.top) problems.push('actions overlap mobile navigation')
      if (actions.bottom > bounds('.hero').bottom) problems.push('action below hero')
    }
    if (!document.querySelector('.city').naturalWidth) problems.push('missing illustration')
    if (document.documentElement.scrollWidth > innerWidth) problems.push('horizontal scroll')
    for (const el of document.querySelectorAll('a, button, nav, h1, h2, summary, .experiment, .email, .story, .choose, .project-name')) {
      const b = el.getBoundingClientRect()
      if (!b.width || el.matches('.skip:not(:focus)')) continue
      if (b.left < -1 || b.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2) {
        problems.push(el.tagName + '.' + el.className + ' overflow')
      }
    }
    for (const a of document.querySelectorAll('a[href^="#"]')) {
      if (!document.getElementById(a.hash.slice(1))) problems.push(a.hash)
    }
    return problems
  })
  if (errors.length) issues.push([width, height, errors])
}

async function download(page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.bio .pill').click()])
  assert.equal(file.suggestedFilename(), 'Ajeet-Kumar-Upadhyay-Resume.pdf')
  const bytes = await readFile(await file.path())
  assert.deepEqual(bytes, await readFile('assets/' + file.suggestedFilename()))
}

async function choose(page, id) {
  const tab = page.locator('.tabs a[href="#' + id + '"]')
  await tab.click()
  assert.equal(await tab.getAttribute('aria-current'), 'true')
  assert.equal(await page.locator('.project:visible').count(), 1)
  assert.equal(await page.locator('.project:visible').getAttribute('id'), id)
  assert.equal(new URL(page.url()).hash, '#' + id)
}

async function liveProjects(page) {
  assert.equal(await page.locator('#projects .project-name').first().textContent(), 'AgentAirlock')
  for (const [name, href] of [
    ['Live demo of AgentAirlock', 'https://agent-airlock-zeta.vercel.app/'],
    ['Live demo of Cohort Lens', 'https://cohort-lens-beta.vercel.app/'],
    ['Cohort Lens on GitHub', 'https://github.com/Ajeetkrup/cohort-lens'],
    ['Live demo of Citation Stress Tester', 'https://citation-stress-tester.ai.studio/']
  ]) {
    await choose(page, name.includes('Cohort') ? 'cohort-lens' : name.includes('Citation') ? 'citation-stress-tester' : 'agent-airlock')
    const link = page.getByRole('link', { name, exact: true })
    assert.ok(await link.isVisible())
    assert.equal(await link.getAttribute('href'), href)
    assert.equal(await link.getAttribute('target'), '_blank')
    assert.equal(await link.getAttribute('rel'), 'noopener')
  }
  await choose(page, 'agent-airlock')
  const airlock = page.locator('#agent-airlock')
  assert.equal(await airlock.locator('.stamp').textContent(), 'Details masked')
  for (const [name, decision] of [
    ['Banking', 'Needs review'], ['SQL', 'Blocked'], ['Outages', 'Allowed'], ['Clinical', 'Details masked']
  ]) {
    const scenario = airlock.getByRole('button', { name, exact: true })
    await scenario.click()
    assert.equal(await scenario.getAttribute('aria-pressed'), 'true')
    assert.equal(await airlock.locator('.stamp').textContent(), decision)
  }
  await choose(page, 'cohort-lens')
  const counts = page.locator('.decisions strong')
  assert.equal(await page.locator('.records i').count(), 60)
  await page.getByRole('button', { name: 'Codes & fills' }).click()
  assert.deepEqual(await counts.allTextContents(), ['36', '0', '24'])
  await page.getByRole('button', { name: 'With notes' }).click()
  assert.deepEqual(await counts.allTextContents(), ['18', '17', '25'])
  await choose(page, 'citation-stress-tester')
  const quote = page.locator('.citation .prompt')
  await page.getByRole('button', { name: 'Short quote' }).click()
  assert.equal(await quote.innerText(), '“Admission is free.”')
  await page.getByRole('button', { name: 'Full source' }).click()
  assert.equal(await quote.innerText(), '“Admission is free only on Sundays.”')
}

async function projects(page) {
  await page.locator('.primary').click()
  await page.waitForURL('**/#projects')
  await liveProjects(page)
  await choose(page, 'pursuitguard')
  await page.locator('.context button').first().click()
  assert.equal(await page.locator('output').textContent(), '7,040 tokens')
  await page.locator('.context button').last().click()
  assert.equal(await page.locator('output').textContent(), '1,940 tokens')
  await choose(page, 'gemmarouter')
  assert.ok(await page.locator('#gemmarouter .experiment').isVisible())
  await page.locator('#gemmarouter summary').press('Enter')
  assert.ok(await page.locator('#gemmarouter .notes p').isVisible())
  await page.locator('.routing button').nth(1).click()
  assert.match(await page.locator('.answer').textContent(), /Ask/)
  await page.locator('.routing button').last().click()
  assert.match(await page.locator('.answer').textContent(), /Skip/)
  await choose(page, 'documind')
  await page.locator('#documind summary').press('Space')
  assert.ok(await page.locator('#documind .notes p').isVisible())
  await page.locator('.clauses button').last().click()
  assert.ok(await page.locator('.amendment').isVisible())
  await page.locator('.clauses button').first().click()
  assert.ok(await page.locator('.amendment').isHidden())
}

try {
  const web = await pageFor(url)
  await web.keyboard.press('Tab')
  assert.ok(await web.locator('.skip:focus-visible').isVisible())
  assert.ok(await web.locator('.skip').evaluate(el => el.clientWidth >= el.scrollWidth))
  await web.keyboard.press('Enter')
  await web.waitForURL('**/#projects')
  await web.locator('footer a').click()
  assert.deepEqual(await web.locator('.meteor').evaluateAll(els => els.map(el => getComputedStyle(el).animationName)), ['none','none','none'])
  await web.locator('nav a[href="#projects"]').click()
  await web.locator('.tabs a').first().press('ArrowRight')
  assert.equal(await web.locator('.project:visible').getAttribute('id'), 'cohort-lens')
  await web.locator('.tabs a:focus').press('End')
  assert.equal(await web.locator('.page-turn span').textContent(), '6 / 6')
  await web.locator('[data-step="1"]').click()
  assert.equal(await web.locator('.project:visible').getAttribute('id'), 'agent-airlock')
  await web.locator('[data-step="-1"]').click()
  assert.equal(await web.locator('.project:visible').getAttribute('id'), 'documind')
  await web.goBack()
  assert.equal(await web.locator('.project:visible').getAttribute('id'), 'agent-airlock')
  await web.goForward()
  assert.equal(await web.locator('.project:visible').getAttribute('id'), 'documind')
  await web.locator('nav a[href="#about"]').click()
  assert.equal(await web.locator('.playback').getAttribute('aria-label'), 'Play sculpture')
  const canvas = web.locator('.model canvas')
  const orbit = await canvas.screenshot()
  assert.ok(orbit.length > 40000)
  await web.locator('.model').press('ArrowLeft')
  assert.equal(orbit.equals(await canvas.screenshot()), false)
  for (const shape of ['Knot','Sphere','Orbit']) {
    const control = web.getByRole('button', { name: shape, exact: true })
    await control.click()
    assert.equal(await control.getAttribute('aria-pressed'), 'true')
    if (shape !== 'Orbit') {
      const shot = await canvas.screenshot({ path: 'tmp/' + shape + '.png' })
      assert.ok(!shot.equals(orbit) && shot.length > 40000)
    }
  }
  await web.locator('.model').press('Space')
  assert.equal(await web.locator('.playback').getAttribute('aria-label'), 'Pause sculpture')
  await web.locator('.playback').click()
  await web.locator('nav a[href="#experience"]').click()
  await web.waitForURL('**/#experience')
  await web.locator('footer a').click()
  await projects(web)
  await web.locator('nav a[href="#about"]').click()
  await web.waitForURL('**/#about')
  await download(web)
  await web.locator('nav a[href="#contact"]').click()
  await web.screenshot({path: 'tmp/contact.png'})
  await web.locator('.copy').click()
  assert.equal(await web.evaluate(() => window.copied), 'upadhyayajeet849@gmail.com')
  await web.locator('footer a').click()
  await web.waitForURL('**/#home')
  const sound = web.locator('.sound')
  assert.equal(await sound.getAttribute('aria-pressed'), 'false')
  await sound.click()
  await web.waitForSelector('.sound[aria-pressed=true]')
  await web.locator('nav a[href="#about"]').click()
  await web.waitForSelector('.mast.compact')
  assert.ok(await sound.evaluate(b => b.getBoundingClientRect().top >= 0))
  await sound.click()
  assert.equal(await sound.getAttribute('aria-pressed'), 'false')
  await web.reload()
  assert.equal(await sound.getAttribute('aria-pressed'), 'false')
  for (const id of ['agent-airlock','cohort-lens','citation-stress-tester','pursuitguard','gemmarouter','documind']) {
    await choose(web,id)
    await audit(web)
  }
  await choose(web,'agent-airlock')
  await web.locator('#projects').screenshot({ path: 'tmp/work.png' })
  await web.locator('footer a').click()
  const screens = [[1920,1080],[1536,864],[1440,900],[1366,768],[1280,720],[1101,670],
    [1024,768],[1024,1366],[912,1368],[820,1180],[768,1024],[768,768],[760,840],
    [900,600],[920,695],[844,390],[568,320],[600,900],[430,932],[414,896],[393,852],[390,844],[375,667],[360,740],[320,640],[320,568]]
  for (const [w, h] of screens) {
    await layout(web, w, h)
    if ([390,320,768,375,1024,920,1280,1101,900,568,844].includes(w)) await web.screenshot({ path: 'tmp/check-' + w + '-' + h + '.png' })
  }
  for (const id of ['agent-airlock','cohort-lens','citation-stress-tester','pursuitguard','gemmarouter','documind']) {
    await choose(web, id)
    await layout(web, 320, 568)
    await audit(web)
  }
  await web.close()
  console.log('Checked web build, navigation, projects, download, ' + screens.length + ' screen sizes and axe-core.')

  const file = await pageFor(local('portfolio-offline.html'), { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, true)
  await layout(file, 390, 844)
  assert.equal(await file.evaluate(() => performance.getEntriesByType('resource').filter(r => /^(file|https?):/.test(r.name)).length), 0)
  assert.ok(await file.evaluate(() => !!document.querySelector('.model canvas').getContext('2d')))
  await file.locator('nav a[href="#projects"]').tap()
  await file.locator('.tabs a[href="#gemmarouter"]').tap()
  await file.locator('.routing button').nth(1).tap()
  assert.match(await file.locator('.answer').textContent(), /Ask/)
  await file.locator('nav a[href="#about"]').tap()
  await file.waitForURL('**/portfolio-offline.html#about')
  await file.getByRole('button', {name:'Knot'}).tap()
  await file.screenshot({ path: 'tmp/offline.png' })
  await download(file)
  await liveProjects(file)
  await file.close()
  console.log('Checked offline file, touch controls, CPU fallback and embedded PDF.')

  const animated = await pageFor(url, { viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' })
  assert.equal(await animated.locator('.playback').getAttribute('aria-label'), 'Pause sculpture')
  const scrollTo = async (selector, position) => {
    await animated.evaluate(async ([selector, position]) => {
      const top = document.querySelector(selector).getBoundingClientRect().top + scrollY - position
      window.scrollTo({top, behavior:'instant'})
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }, [selector, position])
  }
  await scrollTo('#home', -280)
  await animated.waitForSelector('.mast.compact')
  await scrollTo('#home', 0)
  await animated.waitForSelector('.mast:not(.compact)')
  await choose(animated,'pursuitguard')
  await animated.locator('.context button').first().click()
  await choose(animated,'gemmarouter')
  await animated.locator('.routing button').nth(1).click()
  await animated.waitForTimeout(550)
  assert.match(await animated.locator('.answer').textContent(), /Ask/)
  await choose(animated,'documind')
  await animated.locator('.clauses button').last().click()
  assert.equal(await animated.locator('.amendment').isVisible(), true)
  await scrollTo('#experience', 120)
  assert.equal(await animated.locator('nav a[aria-current]').getAttribute('href'), '#experience')
  const progress = Number(await animated.locator('.timeline').evaluate(el => el.style.getPropertyValue('--read')))
  assert.ok(progress > 0 && progress < 1)
  const progressNow = () => animated.locator('.constellation').evaluate(el => el.style.getPropertyValue('--read'))
  const marker = await progressNow()
  await scrollTo('#experience', -80)
  assert.notEqual(await progressNow(), marker)
  await scrollTo('#about', 68)
  await animated.waitForTimeout(350)
  // Compare only the sculpture, excluding the button's hover transition.
  const rect = await animated.locator('.model canvas').boundingBox()
  const frame = () => animated.screenshot({ clip: {
    x: rect.x + 50, y: rect.y + 50, width: rect.width - 100, height: rect.height - 100
  } })
  const initialFrame = await frame()
  await animated.waitForTimeout(500)
  assert.ok(!initialFrame.equals(await frame()))
  await animated.locator('.sculpture-tools .choose button').last().click()
  await animated.waitForTimeout(1150)
  await animated.locator('.playback').click()
  const frozen = await frame()
  await animated.waitForTimeout(300)
  assert.ok(frozen.equals(await frame()))
  await animated.locator('.model').dragTo(animated.locator('.model'), { sourcePosition: { x: 280, y: 200 }, targetPosition: { x: 385, y: 322 } })
  await choose(animated,'gemmarouter')
  await animated.locator('#gemmarouter summary').click()
  await animated.waitForTimeout(550)
  assert.ok(await animated.locator('#gemmarouter .notes p').isVisible())
  await animated.locator('#gemmarouter summary').click()
  await animated.waitForTimeout(550)
  assert.ok(await animated.locator('#gemmarouter .notes p').isHidden())
  await choose(animated,'documind')
  await animated.locator('#documind summary').evaluate(el => { el.click(); el.click(); el.click() })
  await animated.waitForTimeout(650)
  assert.ok(await animated.locator('#documind .notes p').isVisible())
  await scrollTo('#home', -180)
  await animated.emulateMedia({reducedMotion: 'reduce'})
  await animated.waitForFunction(() => document.querySelector('.constellation').style.getPropertyValue('--read') === '1')
  assert.equal(await animated.locator('.playback').getAttribute('aria-label'), 'Play sculpture')
  await animated.close()

  const deep = await pageFor(url + '#gemmarouter')
  assert.equal(await deep.locator('.project:visible').getAttribute('id'), 'gemmarouter')
  await deep.close()

  const basic = await pageFor(url, { javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
  assert.ok(await basic.locator('.poster').isVisible())
  assert.equal(await basic.locator('.project:visible').count(), 6)
  await basic.screenshot({ path: 'tmp/basic.png' })
  await basic.locator('#gemmarouter summary').click()
  assert.ok(await basic.locator('#gemmarouter .notes p').isVisible())
  await basic.close()
  console.log('Checked motion, dragging, disclosure toggles and the no-JavaScript page.')
  assert.deepEqual(issues, [])
  console.log('Portfolio checks passed.')
} finally {
  if (issues.length) console.log(JSON.stringify(issues, null, 2))
  await server.dispose()
  await session.close()
}
