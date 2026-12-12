// Optional offline exercise in a temporary browser profile. No downloads or screenshots.
'use strict'
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const model = require('./remote.js')
const local = file => pathToFileURL(join(__dirname, file)).href
let stage = 'launch'

async function exercise(browser, width) {
  const context = await browser.newContext({ viewport: { width, height: 880 },
    offline: true, acceptDownloads: false, reducedMotion: 'reduce' })
  const issues = []
  context.setDefaultTimeout(4500)
  context.on('request', r => { if (!r.url().startsWith('file:')) issues.push('network') })
  context.on('page', p => {
    p.on('pageerror', () => issues.push('page error'))
    p.on('download', () => issues.push('download'))
    p.on('console', m => { if (m.type() === 'error') issues.push('console error') })
  })
  const fits = async p => {
    const bad = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth ||
      [...document.querySelectorAll('main button,pre,.proof,.panel,.case-link,main table')].some(el =>
        el.clientWidth && el.scrollWidth > el.clientWidth + 1))
    assert(!bad, 'layout overflow')
  }
  try {
    stage = width + ' · home'
    const home = await context.newPage()
    await home.goto(local('index.html'))
    const link = home.locator('#remoteLink')
    assert.equal(await link.getAttribute('href'), 'remote.html')
    await fits(home)
    await home.locator('#language').press('Enter')
    assert.equal(await link.getAttribute('href'), 'remote.html#en')
    await fits(home)
    const [page] = await Promise.all([home.waitForEvent('popup'), link.press('Enter')])
    await page.waitForLoadState()
    assert(await page.evaluate(() => window.opener === null))
    const key = k => page.keyboard.press(k)
    const enter = s => page.locator(s).press('Enter')
    const txt = s => page.locator(s).innerText()
    const focused = async id => assert.equal(await page.evaluate(() => document.activeElement.id), id)
    const sealed = async () => {
      assert.equal(await page.locator('.world,table').count(), 0)
      assert.doesNotMatch(await page.locator('body').textContent(), /CLOSED_EMPTY|APPLIED|R1|R2|UNKNOWN/)
      assert.equal(await txt('pre'), model.create().view().local.join('\n'))
      await fits(page)
    }
    assert.equal(await page.locator('html').getAttribute('lang'), 'en')
    await sealed()
    await enter('#lang')
    await sealed()
    stage = width + ' · keyboard and first call'
    await key('Tab')
    await focused('pick-none')
    await key('Tab')
    await key('Tab')
    await focused('pick-unknown')
    await key('Space')
    await focused('title')
    await sealed()
    await key('Tab')
    await focused('pick-blind')
    await key('Enter')
    await focused('title')
    await enter('.original summary')
    assert.match(await txt('.original summary'), /证据不足/)
    assert.equal(await txt('.original pre'), model.create().view().local.join('\n'))
    assert.match(await txt('.world[data-world=empty] .proof'), /CLOSED_EMPTY/)
    assert.match(await txt('.world[data-world=lost] .proof'), /APPLIED.*R1/)
    await fits(page)

    for (const lang of ['zh-CN','en']) {
      if (lang === 'en') await enter('#lang')
      assert.equal(await page.locator('html').getAttribute('lang'), lang)
      for (const c of model.conditions) {
        await enter('#pick-' + c)
        if (c === 'expired') assert.equal(await page.locator('#pick-keyed').getAttribute('aria-pressed'), 'true')
        if (c === 'inconclusive') assert.equal(await page.locator('#pick-reconcile').getAttribute('aria-pressed'), 'true')
        for (const p of model.policies) {
          stage = [width, lang, c, p].join(' / ')
          await enter('#pick-' + p)
          await focused('pick-' + p)
          assert.equal(await page.locator('tr.active').getAttribute('data-strategy'), p)
          const readout = await page.evaluate(() => ({
            cells: [...document.querySelectorAll('tbody td')].map(el => parseInt(el.textContent, 10)),
            cards: [...document.querySelectorAll('.world')].map(el => ({
              n: parseInt(el.querySelector('.totals strong').textContent, 10),
              pending: !!el.querySelector('.pending'),
              events: el.querySelectorAll('.events li').length,
              receipts: el.querySelector('.refs').textContent.match(/R\d+ \(A\d+\)/g) || []
            }))
          }))
          const cases = id => model.worlds.map(w => model.run(w,id,c))
          assert.deepEqual(readout.cells, model.policies.flatMap(cases).map(r => r.receipts.length))
          assert.deepEqual(readout.cards, cases(p).map(r => ({ n:r.receipts.length, pending:r.pending,
            events:r.events.length, receipts:r.receipts.map(x => x.ref + ' (' + x.request + ')') })))
          await fits(page)
        }
      }
      await enter('.compare-all summary')
      await fits(page)
    }
    stage = width + ' · reset and review'
    for (const id of ['none','done']) {
      await enter('#reset')
      await focused('title')
      await sealed()
      await enter('#pick-' + id)
      await sealed()
      await enter('#pick-keyed')
      assert.equal(await page.locator('#pick-normal').getAttribute('aria-pressed'), 'true')
      assert.match(await txt('.original summary'), id === 'none' ? /did not run/ : /definitely ran/)
    }
    await page.reload()
    await sealed()
    assert.equal(await page.locator('#reset').isHidden(), true)
    for (const [id, file] of [['triageLink','triage'],['poisonLink','poison'],['caseLink','ack']]) {
      assert.equal(await home.locator('#' + id).getAttribute('href'), file + '.html#en')
      await page.goto(local(file + '.html') + '#en')
      await fits(page)
    }
    assert.deepEqual(issues, [])
    console.log('PASS ' + width + 'px · bilingual, sealed evidence, 18 runs per language, keyboard, reset, prior drills, no external requests')
  } finally {
    await context.close()
  }
}

;(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-background-networking'] })
  try {
    for (const width of [1360,768,390,320]) await exercise(browser, width)
  } finally {
    await browser.close()
  }
})().catch(err => {
  console.error('FAIL ' + stage + ' · ' + err.name + (err.code === 'ERR_ASSERTION'
    ? ' · ' + err.message.split('\n')[0] + ' · ' + err.stack.match(/remote-smoke.cjs:(\d+)/)?.[1] : ''))
  process.exitCode = 1
})
