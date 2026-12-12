// Optional end-to-end check. All inputs live inside a fresh, private test folder.
'use strict'
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const root = path.join(__dirname, '..')
const temp = fs.mkdtempSync(path.join(__dirname, '.browser-'))
process.env.TMPDIR = temp
const sum = bytes => createHash('sha256').update(bytes).digest('hex')
const make = name => { const dest = path.join(temp, name); fs.mkdirSync(dest); return dest }
const before = make('before')
const after = make('after')
const testdir = make('pairing')
const sheet = JSON.stringify({ version:1, files:{
  item_a:{name:'fixture-alone.txt', bytes:6}, item_b:{name:'fixture-todo.txt',pending:true},
  item_c:{name:'fixture-gone.svg', bytes:9}
}, unused:'synthetic-marker' })
const single = path.join(testdir, 'fixture-alone.txt')
fs.writeFileSync(single, 'sample')
require('../sample.js')

async function seed(dir, stage) {
  const {text, files} = await ReceiptSample(stage)
  fs.writeFileSync(path.join(dir, 'manifest.json'), text)
  for (const {name,file} of files) {
    const target = path.join(dir, name)
    fs.mkdirSync(path.dirname(target), { recursive:true })
    fs.writeFileSync(target, new Uint8Array(await file.arrayBuffer()))
  }
}
function fingerprint(dir) {
  const rows = []
  for (const name of fs.readdirSync(dir, {recursive:true}).sort()) {
    const file = path.join(dir, name)
    const stat = fs.statSync(file)
    if (stat.isFile()) rows.push([name, stat.mtimeMs, sum(fs.readFileSync(file))])
  }
  return rows
}
let stage = 'setup'
async function run() {
  await seed(before, false)
  await seed(after, true)
  const originals = [before,after,testdir].map(fingerprint)
  const browser = await chromium.launch({
    channel:'chrome', headless:true,
    args:['--disable-background-networking','--disable-sync','--disable-component-update','--disable-crash-reporter']
  })
  try {
    const page = await browser.newPage({ offline:true, viewport:{width:1360,height:900}, acceptDownloads:true })
    const errors = []
    let remote = 0
    page.setDefaultTimeout(6000)
    page.on('pageerror', e => errors.push(e.name))
    page.on('console', m => { if (m.type() === 'error') errors.push('console') })
    page.on('request', req => { if (/^https?:/.test(req.url())) remote++ })
    const el = id => page.locator('#' + id)
    const counts = async list => {
      await page.waitForFunction(values =>
        !document.querySelector('#results').hidden &&
        Array.from(document.querySelectorAll('.metric strong'), el => +el.textContent).join(',') === values.join(','), list)
    }
    const drop = text => page.evaluate(str => {
      const dt = new DataTransfer()
      dt.items.add(new File([str], 'fixture.json', { type:'application/json' }))
      for (const type of ['dragover','drop']) window.dispatchEvent(new DragEvent(type, {dataTransfer:dt, cancelable:true}))
    }, text)
    async function download() {
      const [file] = await Promise.all([page.waitForEvent('download'), el('export').click()])
      assert.equal(file.suggestedFilename(), 'receipt-lens-report.json')
      return fs.readFileSync(await file.path(), 'utf8')
    }
    const first = [5,2,1,2,1]
    const end = [8,0,0,0,0]
    stage = 'local demo and layout'
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href)
    await counts(first)
    assert.equal(await page.locator('tbody tr').count(), 10)
    await page.waitForTimeout(720)
    for (const width of [1360, 768, 390, 320]) {
      await page.setViewportSize({width,height:width > 800 ? 900 : 844})
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
      if (process.argv.includes('--preview') && [1360,390].includes(width)) {
        const dest = path.join(__dirname, '.runtime')
        fs.mkdirSync(dest,{recursive:true})
        const buffer = await page.screenshot({animations:'disabled'})
        fs.writeFileSync(path.join(dest, 'view-' + width + '.png'), buffer, {flag:'wx'})
      }
    }
    await el('help').click()
    await page.locator('dialog[open]').waitFor()
    await page.keyboard.press('Escape')
    await page.setViewportSize({width:1360,height:900})
    stage = 'filters and animated comparison'
    await page.locator('.metric.duplicate').click()
    assert.equal(await page.locator('tbody tr').count(), 1)
    assert.equal(await page.locator('tbody .tag.extra').count(), 1)
    await el('filter').click()
    await el('query').fill('潮位')
    assert.equal(await page.locator('tbody .tag.damaged').count(), 1)
    await el('play').click()
    await counts(end)
    if (process.argv.includes('--preview')) {
      const image = await page.screenshot({animations:'disabled'})
      fs.writeFileSync(path.join(__dirname, '.runtime', 'view-after.png'), image, {flag:'wx'})
    }
    await el('before').click()
    await counts(first)
    console.log('PASS 1/5 · 本地启动、四种宽度、筛选、搜索、播放对比')
    stage = 'directory input and download'
    await el('directory').setInputFiles(before)
    await el('reset').waitFor()
    await counts(first)
    const report = JSON.parse(await download())
    assert.deepEqual(report.counts,{expected:8,actual:8,ok:5,missing:2,damaged:1,extra:2,duplicate:1,unverified:0})
    assert.equal(report.issues.length,6)
    assert.doesNotMatch(JSON.stringify(report), /[\u4e00-\u9fff]|\.wav|[a-f0-9]{64}/)
    await el('directory').setInputFiles(after)
    await counts(end)
    console.log('PASS 2/5 · 两次真实目录选择、匿名报告下载')
    stage = 'drop, pending, redaction'
    await drop(sheet)
    await el('activity').waitFor()
    assert.equal(await el('results').isVisible(),false)
    await el('directory').setInputFiles(testdir)
    await counts([1,1,0,0,0,1])
    assert.doesNotMatch(await download(), /fixture|synthetic|\.txt|\.svg|item_|[a-f0-9]{64}/)
    assert.equal(await page.locator('tbody .unverified').count(),1)
    await el('reset').click()
    await counts(first)
    assert.doesNotMatch(await page.locator('body').innerText(), /fixture|synthetic/)
    console.log('PASS 3/5 · 先拖放清单、后配对目录、待核查与清空')
    stage = 'reverse pairing and invalid input'
    await el('directory').setInputFiles(testdir)
    await el('activity').waitFor()
    await el('manifest').setInputFiles({name:'sheet.json', mimeType:'application/json', buffer:Buffer.from(sheet)})
    await counts([1,1,0,0,0,1])
    await drop('{fixture-bad')
    await page.waitForFunction(() => document.getElementById('activity-title').textContent === '体检未完成')
    assert.equal(await el('results').isVisible(),false)
    assert.doesNotMatch(await page.locator('body').innerText(), /fixture-bad/)
    await el('cancel').click()
    await counts(first)
    console.log('PASS 4/5 · 先选目录、后导入清单、错误输入与恢复')
    stage = 'read-only and offline'
    assert.deepEqual([before,after,testdir].map(fingerprint), originals)
    assert.equal(remote,0)
    assert.deepEqual(errors,[])
    console.log('PASS 5/5 · 源文件名称、内容和修改时间未变，页面 HTTP(S) 请求 0，脚本错误 0')
  } finally { await browser.close() }
}
run().catch(e => {
  console.error('Browser check failed during ' + stage + ' (' + e.name + ').')
  process.exitCode = 1
}).finally(() => fs.rmSync(temp,{recursive:true,force:true}))
