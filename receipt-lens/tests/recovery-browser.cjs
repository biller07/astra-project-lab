// Optional integration test. Uses installed Chrome + Playwright, only file: pages
// and downloads generated during the test. Pass a standalone copy as argv[2].
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const assert = require('node:assert/strict')
const Lens = require('../core.js')
const sample = require('../recovery-sample.js')
require.resolve('playwright')
const scratch = fs.mkdtempSync(path.join(__dirname,'.browser-recovery-'))
process.env.TMPDIR = process.env.TMP = process.env.TEMP = scratch
const {chromium} = require('playwright')
const project = name => pathToFileURL(path.resolve(__dirname,'..',name)).href
const widths = [320,390,768,960,1360]
const sources = [project('recovery.html')]
if (process.argv[2]) sources.push(pathToFileURL(path.resolve(process.argv[2])).href)
let phase
async function shot(page,id) {
  if (process.env.PREVIEW_DIR) await page.screenshot({path:path.join(process.env.PREVIEW_DIR,id+'.png'),fullPage:true})
}
async function fit(page) {
  const overflow = await page.evaluate(() => [...document.querySelectorAll('html,section,table,td,th,button,pre,summary')]
    .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth+1).map(el => el.tagName))
  assert.deepEqual(overflow,[])
}
async function download(page,selector) {
  const [d] = await Promise.all([page.waitForEvent('download'),page.locator(selector).click()])
  return {name:d.suggestedFilename(),mimeType:'application/json',buffer:fs.readFileSync(await d.path())}
}
async function run() {
  const browser = await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,
    env:{HOME:scratch,TMPDIR:scratch,PATH:process.env.PATH},
    args:['--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run',
      '--host-resolver-rules=MAP * ~NOTFOUND','--disk-cache-dir=' + path.join(scratch,'cache')]})
  try {
    const ctx = await browser.newContext({offline:true,serviceWorkers:'block',locale:'zh-CN'})
    const errors = []
    ctx.on('request',req => {
      if (!['file:','blob:','data:'].includes(new URL(req.url()).protocol)) errors.push('external')
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(4500)
    page.on('pageerror',e => errors.push(e.name))
    page.on('console',msg => { if (msg.type() === 'error') errors.push('console') })
    await page.addInitScript(() => {
      window.reads = []
      const read = Blob.prototype.arrayBuffer
      Blob.prototype.arrayBuffer = function () {
        window.reads.push(this.size)
        return read.call(this)
      }
    })
    const $ = selector => page.locator(selector)
    const text = selector => $(selector).innerText()
    console.log('Chrome',browser.version(),'offline')
    for (const [index,url] of sources.entries()) {
      const kind = index === 0 ? 'project' : 'standalone'
      for (const width of widths) {
        phase = kind + ' / ' + width
        await page.setViewportSize({width,height:850})
        await page.goto(url)
        assert.deepEqual(errors,[])
        assert.deepEqual(await page.evaluate(() => window.reads),[])
        assert.equal(await $('input').count(),0)
        assert.equal(await $('#history tr').count(),3)
        assert.match(await text('#history .focus'),/pending/)
        assert.equal(await $('[data-mode="original"]').isDisabled(),true)
        await fit(page)
        if (!index && width === 1360) await shot(page,'question')
        await $('[data-answer="same"]').focus()
        await page.keyboard.press('Enter')
        await $('#evidence').waitFor()
        assert.match(await text('#explain'),/再看前次/)
        assert.match(await text('#outcome'),/通过 · 3 \/ 3/)
        assert.deepEqual(await page.evaluate(() => window.reads),[96,524305,96,5])
        const comparison = await text('#history')
        assert.match(comparison,/内容一致[\s\S]+无法确认[\s\S]+仅在后次/)
        await $('[data-answer="uncertain"]').click()
        assert.match(await text('#explain'),/判断正确/)
        await $('[data-mode="changed"]').click()
        await $('#evidence').waitFor()
        assert.match(await text('#outcome'),/损坏 · 2 \/ 3/)
        assert.equal(await text('#tail'),'02 02 02 02 03')
        assert.match(await text('#current .focus'),/524,305 B\s+损坏/)
        await fit(page)
        if (!index && [390,1360].includes(width)) await shot(page,'changed-'+width)
        await $('[data-mode="missing"]').click()
        await $('#recap').waitFor()
        assert.match(await text('#outcome'),/缺失 · 2 \/ 3/)
        assert.equal(await text('#tail'),'无文件可读')
        assert.deepEqual(await page.evaluate(() => window.reads),[96,524305,96,5,96,524305,96,5,96,96])
        assert.match(await text('#recap'),/原样通过.*损坏.*缺失.*无法确认/)
        assert.equal(await text('#history'),comparison)
        await $('summary').click()
        await fit(page)
        assert.equal(await $('#before').textContent(),sample.before)
        assert.equal(await $('#after').textContent(),sample.after)
        await page.evaluate(() => {
          for (const mode of ['original','changed','missing']) document.querySelector('[data-mode="'+mode+'"]').click()
        })
        await $('#evidence').waitFor()
        assert.match(await text('#outcome'),/缺失 · 2 \/ 3/)
        await page.evaluate(() => {
          document.querySelector('[data-mode="changed"]').click()
          document.getElementById('reset').click()
        })
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
        assert.ok(await $('#audit').isHidden() && await $('#recap').isHidden())
        assert.equal(await $('#current').textContent(),'')
        assert.doesNotMatch(await text('#history'),/无法确认/)
        assert.equal(await $('[aria-pressed="true"]').count(),0)
        assert.deepEqual(errors,[])
        console.log('PASS',phase,'· answer · 3 cases · read sizes · switching · reset · layout')
      }
      phase = kind + ' / transfer'
      await $('summary').click()
      const left = await download(page,'#download-before')
      const right = await download(page,'#download-after')
      assert.equal(left.buffer.toString(),sample.before)
      assert.equal(right.buffer.toString(),sample.after)
      await page.goto(project('index.html')+'#compare')
      await $('#file-left').setInputFiles(left)
      await $('#activity').waitFor()
      await $('#file-right').setInputFiles(right)
      await $('#results').waitFor()
      const report = JSON.parse((await download(page,'#export')).buffer)
      assert.deepEqual(report,Lens.redactedComparison(sample.compare()))
      assert.deepEqual(errors,[])
      console.log('PASS',phase,'· both JSON downloads → original comparison page → redacted report')
    }
    console.log('PASS · 0 page errors · 0 external requests')
    await ctx.close()
  } finally { await browser.close() }
}
run().catch(e => {
  console.error(phase || 'launch',e.name,e.message.split('\n').slice(0,8).join(' ').replace(/\/(?:Users|Applications|private)\/\S+/g,'<local>'))
  process.exitCode = 1
}).finally(() => fs.rmSync(scratch,{recursive:true,force:true}))
