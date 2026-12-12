// Optional local UI regression. Chrome uses a temporary profile and offline pages.
'use strict'
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const lab = require('./commit.js')
let stage = 'launch'
const url = name => pathToFileURL(join(__dirname, name)).href

async function exercise(browser, width) {
  stage = width + ' · open'
  const page = await browser.newPage({ viewport: { width, height: 880 }, offline: true, reducedMotion: 'reduce' })
  const issues = []
  page.setDefaultTimeout(4500)
  page.on('request', req => { if (!req.url().startsWith('file:')) issues.push('external request') })
  page.on('pageerror', () => issues.push('page error'))
  page.on('console', msg => { if (msg.type() === 'error') issues.push('console error') })
  const key = k => page.keyboard.press(k)
  const enter = s => page.locator(s).press('Enter')
  const focus = s => page.locator(s).evaluate(el => document.activeElement === el)
  const count = () => page.locator('#choices :checked').count()
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll('button, label span, .choice, .lane, .player, .path')].every(el =>
      !el.clientWidth || el.scrollWidth <= el.clientWidth + 1))
  try {
    await page.clock.install()
    await page.goto(url('index.html'))
    await enter('#commit-link')
    await page.waitForURL(url('commit.html'))
    for (const fault of lab.faults) {
      stage = width + ' · predict ' + fault
      await enter('[data-fault="' + fault + '"]')
      assert.equal(await count(), 0)
      assert(await page.locator('#reveal').isDisabled())
      assert.equal(await page.locator('.lane').count(), 0)
      assert.equal(await page.locator('#reason').textContent(), '')
      assert.equal(await page.locator('#choices .break').count(), fault === 'none' ? 0 : 3)
      assert(await fits(), 'prediction overflow')
      await page.focus('[data-fault="none"]')
      await key('Tab')
      for (const [i, policy] of lab.policies.entries()) {
        assert(await focus('input[name="' + policy + '"][value="0"]'), 'radio focus')
        await key('Space')
        for (let n = 0; n < i; n++) await key('ArrowRight')
        assert.equal(await count(), i + 1)
        assert.equal(await page.locator('#reveal').isDisabled(), i < 2)
        await key('Tab')
      }
      assert(await focus('#reveal'))
      await key('Enter')
      assert(await focus('#step'))
      assert.deepEqual(await page.locator('.lane-head span').allTextContents(), ['预测 0 次','预测 1 次','预测 2 次'])
      assert(await page.locator('#conclusion').isHidden())
      assert.equal(await page.locator('#cut').isHidden(), fault === 'none')
      stage = width + ' · controls ' + fault
      if (fault !== 'none') {
        await enter('#cut')
        assert.match(await page.locator('#step').innerText(), /消费者中断/)
        await enter('#prev')
        assert.match(await page.locator('#step').innerText(), fault === 'between' ? /第一步/ : /第二步/)
        await enter('#next')
        assert.match(await page.locator('#step').innerText(), /消费者中断/)
      }
      await page.focus('#cursor')
      await key('Home')
      await key('ArrowRight')
      assert.equal(await page.locator('#cursor').inputValue(), '1')
      await key('End')
      await enter('#play')
      await page.clock.runFor(1550)
      await key('Space')
      const paused = await page.locator('#cursor').inputValue()
      assert(+paused >= 1 && +paused < 4, 'replay')
      await page.clock.runFor(3100)
      assert.equal(await page.locator('#cursor').inputValue(), paused)

      stage = width + ' · every frame ' + fault
      const snapshots = await page.evaluate(() => {
        const cursor = document.querySelector('#cursor')
        const results = []
        for (let i = 0; i <= +cursor.max; i++) {
          cursor.value = i
          cursor.dispatchEvent(new Event('input'))
          const lanes = [...document.querySelectorAll('.lane')]
          results.push({
            final: !document.querySelector('#conclusion').hidden,
            fits: document.documentElement.scrollWidth <= innerWidth &&
              lanes.every(el => el.scrollWidth <= el.clientWidth + 1),
            lanes: lanes.map(el => [el.dataset.policy, el.dataset.kind,
              ...[...el.querySelectorAll('dd')].map(d => d.textContent)])
          })
        }
        return results
      })
      const frames = lab.compare(fault)
      assert.equal(snapshots.length, frames.length)
      for (const [i, frame] of frames.entries()) {
        assert.equal(snapshots[i].final, i === frames.length - 1)
        assert(snapshots[i].fits, 'frame overflow')
        assert.deepEqual(snapshots[i].lanes, frame.lanes.map(e => [
          e.policy, e.held ? 'hold' : e.kind, e.writes.length + ' 次' + (e.writes.length ? ' · ' + e.writes.join('、') : ''),
          e.marked ? '已记' : '未记', e.acked ? '已确认' : '未确认'
        ]))
      }
      stage = width + ' · debrief ' + fault
      assert.equal(await page.locator('#reason').textContent(), '')
      await enter('#review summary')
      await page.waitForFunction(() => document.querySelector('#reason').textContent.length > 0)
      assert(await fits(), 'debrief overflow')
      await page.locator('#cursor').press('Home')
      assert(await page.locator('#conclusion').isHidden())
      assert.equal(await page.locator('#reason').textContent(), '')
      await enter('#end')
      assert(await page.locator('#conclusion').isVisible())
      if (fault === 'between') {
        await enter('#reset')
        assert(await focus('#task'))
        assert.equal(await count(), 0)
        await page.locator('input[name="late"][value="2"]').press('Space')
        assert.equal(await count(), 1)
      }
    }
    stage = width + ' · reload and return'
    await page.reload()
    assert(await page.locator('#replay').isHidden())
    assert.equal(await count(), 0)
    await enter('.brand')
    await page.waitForURL(url('index.html'))
    assert.equal(await page.locator('[data-case=timeout]').getAttribute('aria-pressed'), 'true')
    assert.deepEqual(issues, [])
    console.log('PASS ' + width + 'px · 25 frames / 3 policies, keyboard, playback, reset, offline links, layout')
  } finally {
    await page.close()
  }
}

;(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--disable-background-networking'] })
  try {
    for (const width of [1360, 768, 390, 320]) await exercise(browser, width)
  } finally {
    await browser.close()
  }
})().catch(error => {
  console.error('FAIL ' + stage + ' · ' + error.name + (error.code === 'ERR_ASSERTION'
    ? ' · ' + error.message.split('\n')[0] + ' · ' + error.stack.match(/commit-smoke.cjs:(\d+)/)?.[1] : ''))
  process.exitCode = 1
})
