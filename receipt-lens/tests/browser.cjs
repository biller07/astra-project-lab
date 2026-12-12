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
require('../pair-sample.js')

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
  const parts = ReceiptPartSample('single')
  const fullFolder = make('all-three')
  const shortFolder = make('only-p2')
  const conflict = make('conflicting-sheet')
  fs.writeFileSync(path.join(conflict,'fixture.json'),parts.after)
  for (const dir of [fullFolder,shortFolder]) {
    for (const {name,file} of parts.directory(dir === fullFolder)) {
      fs.writeFileSync(path.join(dir,name),Buffer.from(await file.arrayBuffer()))
    }
  }
  const inputs = [before,after,testdir,fullFolder,shortFolder,conflict]
  const originals = inputs.map(fingerprint)
  const browser = await chromium.launch({
    channel:'chrome', headless:true, env:{HOME:temp,TMPDIR:temp,PATH:process.env.PATH},
    args:['--disable-background-networking','--disable-sync','--disable-component-update','--disable-crash-reporter','--disable-extensions','--host-resolver-rules=MAP * ~NOTFOUND']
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
    const drop = (text, id) => page.evaluate(([str, target]) => {
      const dt = new DataTransfer()
      dt.items.add(new File([str], 'fixture.json', { type:'application/json' }))
      const surface = target ? document.getElementById(target) : window
      for (const type of ['dragover','drop']) surface.dispatchEvent(new DragEvent(type, {dataTransfer:dt, cancelable:true, bubbles:true}))
    }, [text,id])
    async function download(expected = 'receipt-lens-report.json', action = 'export') {
      const [file] = await Promise.all([page.waitForEvent('download'), el(action).click()])
      assert.equal(file.suggestedFilename(), expected)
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
    console.log('PASS 1/12 · 本地启动、四种宽度、筛选、搜索、播放对比')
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
    console.log('PASS 2/12 · 两次真实目录选择、匿名报告下载')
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
    console.log('PASS 3/12 · 先拖放清单、后配对目录、待核查与清空')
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
    console.log('PASS 4/12 · 先选目录、后导入清单、错误输入与恢复')
    stage = 'receipt comparison on desktop and small screens'
    await el('pair-mode').click()
    const compared = [1,1,1,2,1]
    await counts(compared)
    const row = name => page.locator('tbody tr').filter({hasText:name})
    assert.match(await row('白塔.mp4').innerText(), /仅在前次/)
    assert.match(await row('白塔.jpg').innerText(), /无法确认/)
    assert.match(await row('风速').innerText(), /未完成/)
    assert.match(await row('潮位').innerText(), /内容变化/)
    for (const width of [1360,768,390,320]) {
      await page.setViewportSize({width,height:width > 800 ? 960 : 844})
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true)
      if (process.argv.includes('--preview') && [1360,390].includes(width)) {
        const shot = await page.screenshot({animations:'disabled',fullPage:true})
        fs.writeFileSync(path.join(__dirname,'.runtime','compare-' + width + '.png'), shot, {flag:'wx'})
      }
    }
    await el('legacy').focus()
    await page.keyboard.press('Enter')
    await counts([1,1,0,4,0])
    assert.match(await row('潮位').innerText(), /无法确认/)
    await el('with-hashes').click()
    await counts(compared)
    await el('swap').click()
    assert.match(await row('白塔.mp4').innerText(), /仅在后次/)
    assert.match(await row('日落').innerText(), /仅在前次/)
    await el('legacy').click()
    await counts([1,1,0,4,0])
    assert.match(await row('白塔.mp4').innerText(), /仅在后次/)
    await el('with-hashes').click()
    await counts(compared)
    await el('swap').click()
    console.log('PASS 5/12 · 双回执、旧版无摘要、互换方向、键盘与四档宽度')
    stage = 'comparison file inputs and export'
    await page.setViewportSize({width:1360,height:900})
    await el('file-left').setInputFiles(path.join(before,'manifest.json'))
    await el('activity').waitFor()
    assert.equal(await el('results').isVisible(),false)
    await drop(sheet,'pick-right')
    await counts([2,8,0,1,0])
    await page.locator('.metric.uncertain').click()
    assert.equal(await page.locator('tbody tr').count(),1)
    const downloaded = await download('receipt-lens-report-comparison.json')
    const anonymous = JSON.parse(downloaded)
    assert.equal(anonymous.kind,'receipt-comparison')
    assert.equal(anonymous.version,2)
    assert.equal(anonymous.directoryChecked,false)
    assert.equal(anonymous.items.length,11)
    assert.deepEqual(anonymous.counts,{afterOnly:2,beforeOnly:8,changed:0,uncertain:1,same:0})
    assert.doesNotMatch(downloaded, /fixture|synthetic|item_|\.txt|\.svg|[a-f0-9]{64}|[\u4e00-\u9fff]/)
    await el('file-right').setInputFiles(path.join(after,'manifest.json'))
    await counts([0,0,0,0,8])
    console.log('PASS 6/12 · 两个独立输入、拖放配对、筛选时导出完整匿名报告')
    stage = 'comparison errors and state isolation'
    await drop('{bad-synthetic-json','pick-left')
    await page.waitForFunction(() => document.getElementById('activity-title').textContent === '回执未能读取')
    assert.equal(await el('export').isVisible(),false)
    assert.doesNotMatch(await page.locator('body').innerText(),/bad-synthetic-json/)
    await el('cancel').click()
    await counts(compared)
    await el('audit-mode').click()
    await counts(first)
    await el('play').click()
    await el('pair-mode').click()
    await counts(compared)
    await page.waitForTimeout(3600)
    assert.equal(await page.locator('tbody .tag.changed').count(),1)
    console.log('PASS 7/12 · 失败时隐藏旧结果、清空恢复、切换模式取消旧动画')
    stage = 'full selection, single part, reversal and anonymous export'
    const exportPair = async () => {
      const json = await download('receipt-lens-report-comparison.json')
      const value = JSON.parse(json)
      assert.equal(value.directoryChecked,false)
      assert.equal(value.version,2)
      assert.doesNotMatch(json,/added|missing|deleted|filename|\.mp4|\.json|fixture|海岸|[a-f0-9]{64}/i)
      return value
    }
    const narrow = [0,2,0,0,1]
    await el('parts-link').click()
    await counts(narrow)
    assert.equal(await page.locator('tbody .beforeOnly').count(),2)
    assert.match(await row('_p3.mp4').innerText(), /后次清单未列出/)
    assert.doesNotMatch(await el('rows').innerText(),/已删除|已丢失|文件不存在/)
    await page.locator('.metric.beforeOnly').click()
    assert.equal(await page.locator('tbody tr').count(),2)
    assert.deepEqual(await exportPair(),require('../examples/parts.report.json'))
    await el('full').click()
    await counts([0,0,0,0,3])
    assert.equal((await exportPair()).counts.same,3)
    await el('single').click()
    await counts(narrow)
    await el('swap').click()
    await counts([2,0,0,0,1])
    assert.equal((await exportPair()).counts.afterOnly,2)
    await el('swap').click()
    await counts(narrow)
    console.log('PASS 8/12 · 全选、仅选 P2、双向筛选与 v2 脱敏下载')
    stage = 'separate real audit of two synthetic directories'
    const proof = async (id, missing) => {
      await el(id).click()
      await el('export-proof').waitFor()
      assert.match(await el('proof-result').innerText(),new RegExp('缺失 ' + missing + ' 项'))
      const json = await download('receipt-lens-report.json','export-proof')
      assert.doesNotMatch(json,/海岸|\.mp4|[a-f0-9]{64}/)
      const data = JSON.parse(json)
      assert.equal(data.version,1)
      assert.equal(data.counts.missing,missing)
      assert.equal(data.counts.ok,3 - missing)
      assert.equal(data.issues.length,missing)
    }
    await proof('complete-dir',0)
    await proof('partial-dir',2)
    assert.deepEqual(await exportPair(),require('../examples/parts.report.json'))
    await proof('complete-dir',0)
    await page.mouse.move(0,0)
    for (const width of [1360, 840, 768, 520, 390, 320]) {
      stage = 'parts layout ' + width
      await page.setViewportSize({width,height:width > 800 ? 960 : 844})
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
        [...document.querySelectorAll('.metric,#proof,.pair-heading,#part-range,.toolbar')].every(n=>n.scrollWidth<=n.clientWidth+1)))
      if (process.argv.includes('--preview') && [1360,390].includes(width)) {
        const shot = await page.screenshot({animations:'disabled',fullPage:true})
        fs.writeFileSync(path.join(__dirname,'.runtime','parts-' + width + '.png'),shot,{flag:'wx'})
      }
    }
    console.log('PASS 9/12 · 相同回执与两个目录，体检缺失分别为 0 和 2，对比报告不变，六档布局通过')
    stage = 'old receipts, interrupted job, no phantom report'
    await el('legacy').click()
    await counts([0,2,0,1,0])
    assert.ok(await el('export-proof').isHidden())
    assert.equal((await exportPair()).counts.uncertain,1)
    await proof('partial-dir',2)
    assert.match(await el('proof-result').innerText(),/仅核对大小/)
    await el('cancelled').click()
    await el('activity').waitFor()
    assert.ok(await el('export').isHidden() && await el('export-proof').isHidden())
    assert.ok(await el('swap').isDisabled())
    assert.match(await el('activity-title').innerText(),/未生成后次回执/)
    assert.equal(await page.locator('tbody tr').count(),0)
    await el('cancel').click()
    await counts([0,2,0,1,0])
    await el('with-hashes').click()
    await counts(narrow)
    assert.deepEqual(await exportPair(),require('../examples/parts.report.json'))
    console.log('PASS 10/12 · 无摘要、取消无新回执、旧报告清空与重试')
    stage = 'imported pair, hand off earlier entries to user-selected folder'
    await page.setViewportSize({width:1360,height:960})
    for (const folder of [fullFolder,shortFolder,conflict]) {
      stage = 'begin imported pair in comparison mode'
      await el('pair-mode').click()
      await counts(compared)
      await drop(parts.before,'pick-left')
      stage = 'wait for imported left receipt'
      await el('activity').waitFor()
      await drop(parts.after,'pick-right')
      stage = 'wait for imported right receipt'
      await counts(narrow)
      assert.ok(await el('part-range').isHidden())
      assert.ok(await el('proof-buttons').isHidden())
      assert.deepEqual(await exportPair(),require('../examples/parts.report.json'))
      stage = 'transfer earlier receipt to directory mode'
      await el('audit-earlier').click()
      await el('activity').waitFor()
      assert.match(await el('activity-title').innerText(),/前次清单已就绪.*3 项/)
      assert.ok(await el('export').isHidden())
      await el('directory').dispatchEvent('change')
      assert.match(await el('message').innerText(),/尚未核对新目录/)
      assert.ok(await el('export').isHidden())
      stage = 'audit transferred receipt ' + (folder === fullFolder ? 'complete' : 'partial')
      await el('directory').setInputFiles(folder)
      if (folder === conflict) {
        await page.waitForFunction(()=>document.querySelector('#activity-title').textContent==='体检未完成')
        assert.match(await el('activity-note').innerText(),/同名清单/)
        assert.ok(await el('export').isHidden())
        await el('cancel').click()
        await counts(first)
        continue
      }
      await counts(folder===fullFolder ? [3,0,0,0,0] : [1,2,0,0,0])
      const audited = JSON.parse(await download())
      assert.equal(audited.counts.missing,folder===fullFolder ? 0 : 2)
      assert.equal(audited.version,1)
      assert.doesNotMatch(JSON.stringify(audited),/海岸|\.mp4|fixture|[a-f0-9]{64}/)
    }
    console.log('PASS 11/12 · 拖入合成回执，转到目录体检，核对两份磁盘夹具，拒绝冲突的同名清单')
    stage = 'both direct entry points'
    await page.goto(pathToFileURL(path.join(root,'index.html')).href + '#parts')
    await counts(narrow)
    await el('coast').click()
    await counts(compared)
    stage = 'read-only and offline'
    assert.deepEqual(inputs.map(fingerprint), originals)
    assert.equal(remote,0)
    assert.deepEqual(errors,[])
    console.log('PASS 12/12 · 源文件名称、内容和修改时间未变，页面 HTTP(S) 请求 0，脚本错误 0')
  } finally { await browser.close() }
}
run().catch(e => {
  console.error('Browser check failed during ' + stage + ' (' + e.name + ').')
  process.exitCode = 1
}).finally(() => fs.rmSync(temp,{recursive:true,force:true}))
