// Offline file: integration. Optional argv[2] points to the pinned old index.html.
'use strict'
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const {pathToFileURL} = require('node:url')
const {createHash} = require('node:crypto')
const seed = require('../examples/create-locations.cjs')
require.resolve('playwright')
const temp = fs.mkdtempSync(path.join(__dirname,'.browser-locations-'))
process.env.TMPDIR = process.env.TMP = process.env.TEMP = temp
const {chromium} = require('playwright')
const root = path.join(temp,'exercise')
const current = pathToFileURL(path.resolve(__dirname,'../index.html')).href
const original = process.argv[2] && pathToFileURL(path.resolve(process.argv[2])).href
const shot = async (page,id) => {
  if (process.env.PREVIEW_DIR) await page.screenshot({path:path.join(process.env.PREVIEW_DIR,id+'.png'),fullPage:true,animations:'disabled'})
}
const checksum = bytes => createHash('sha256').update(bytes).digest('hex')
function fingerprint() {
  const files = fs.readdirSync(root,{recursive:true}).sort().filter(rel => fs.statSync(path.join(root,rel)).isFile())
  return files.map(rel => {
    const name = path.join(root,rel)
    return [rel, fs.statSync(name).mtimeMs, checksum(fs.readFileSync(name))]
  })
}
let phase = 'setup'
async function run() {
  await seed(root)
  const inputs = fingerprint()
  await assert.rejects(seed(root),{code:'EEXIST'})
  const browser = await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,
    env:{HOME:temp,TMPDIR:temp,PATH:process.env.PATH},args:[
      '--disable-background-networking','--disable-sync','--disable-component-update','--no-first-run',
      '--host-resolver-rules=MAP * ~NOTFOUND','--disk-cache-dir='+path.join(temp,'cache')]})
  try {
    const ctx = await browser.newContext({offline:true,serviceWorkers:'block',locale:'zh-CN',acceptDownloads:true})
    const errors = []
    ctx.on('request',req => {
      if (!['file:','blob:','data:'].includes(new URL(req.url()).protocol)) errors.push('external')
    })
    const page = await ctx.newPage()
    page.on('pageerror',e=>errors.push(e.name))
    page.on('console',msg=>{if(msg.type()==='error') errors.push('console')})
    page.setDefaultTimeout(5200)
    const $ = s => page.locator(s)
    async function choose(id,file) {
      const [input] = await Promise.all([page.waitForEvent('filechooser'),$(id).click()])
      await input.setFiles(file)
    }
    async function pair(mode) {
      await choose('#load',path.join(root,'manifest.json'))
      await $('#activity-title').filter({hasText:'清单已就绪'}).waitFor()
      assert.equal(await $('#results').isHidden(),true)
      assert.equal(await $('.location-path').count(),0)
      await choose('#pick',path.join(root,mode))
    }
    async function download(id,expected) {
      const [d] = await Promise.all([page.waitForEvent('download'),$(id).click()])
      assert.equal(d.suggestedFilename(),expected)
      const text = fs.readFileSync(await d.path(),'utf8')
      assert.doesNotMatch(text,/[\u3400-\u9fff]|\.txt|[0-9a-f]{64}|sha256|modified|bytes|name|path|stack|error/i)
      return JSON.parse(text)
    }
    const v1 = () => download('#export','receipt-lens-report.json')
    const anon = () => download('#export-locations','receipt-lens-locations.json')
    const counts = () => $('.metric strong').evaluateAll(els=>els.map(x=>+x.textContent))
    const fit = async () => assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll(
      'html,.intro,.actions,#location-link,#results,#location-panel,#location-demo,button,.location-side,.location-path,.location-sides')]
      .filter(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1).map(e=>e.id||e.className||e.tagName)),[])
    const viewport = width=>page.setViewportSize({width,height:920})
    console.log('Chrome',browser.version(),'offline')
    await viewport(1360)
    let old
    if (original) {
      phase = 'baseline'
      await page.goto(original)
      await $('#results').waitFor()
      await pair('shared')
      await $('#results').waitFor()
      assert.deepEqual(await counts(),[0,3,1,4,0,1])
      assert.equal(await $('#location-panel').count(),0)
      old = await v1()
      if (process.env.PREVIEW_DIR) fs.writeFileSync(path.join(process.env.PREVIEW_DIR,'before-shared.json'),JSON.stringify(old,null,2))
      await shot(page,'before-shared')
      console.log('PASS baseline / real selectors / shared, no hints',JSON.stringify(old.counts))
    }
    phase = 'exercise'
    await page.goto(current)
    await $('#results').waitFor()
    await $('#location-link').click()
    await $('#location-panel').waitFor()
    assert.match(page.url(),/#locations$/)
    const cases = {
      single:[1,1,[1,2,1,3,0,1]],
      spread:[1,2,[1,2,1,4,1,1]],
      shared:[2,1,[0,3,1,4,0,1]],
      decoys:[0,0,[1,2,1,3,0,1]]
    }
    for (const width of [1360,960,768,390,320]) {
      await viewport(width)
      for (const [mode,[left,right,expected]] of Object.entries(cases)) {
        phase = width+' / '+mode
        await $('[data-case='+mode+']').click()
        await $('[data-case='+mode+'][aria-pressed=true]').waitFor()
        await fit()
        assert.deepEqual(await counts(),expected)
        assert.equal(await $('.location-side:first-child bdi').count(),left)
        assert.equal(await $('.location-side:last-child bdi').count(),right)
        const summary = await $('#location-summary').innerText()
        const body = await $('#location-body').innerText()
        assert.match(summary,/1 项无摘要/)
        assert.doesNotMatch(body,/风向|雨量/)
        if (mode==='decoys') assert.match(summary,/0 组.*2 项未找到.*相差 1 字节/)
        if (mode==='single') assert.match(body,/可能改了名字/)
        if (mode==='spread'||mode==='shared') assert.match(body,/不能唯一配对/)
        if (mode==='shared') {
          assert.match(body,/缺失[\s\S]*损坏[\s\S]*海岸信号/)
          assert.match(body,/19 字节 · 完整 SHA-256 相同/)
          assert.doesNotMatch(body,/潮汐/)
        }
        if (width===390 && mode==='spread') await shot(page,'spread-mobile')
      }
      console.log('PASS',width,'4 cases · counts, ambiguity, decoy, no page overflow')
    }
    await viewport(1360)
    phase = 'user-selected shared'
    await $('#location-link').click()
    await $('#demo').waitFor()
    await pair('shared')
    await $('#location-panel').waitFor()
    assert.equal(await $('#sample-tag').isHidden(),true)
    assert.equal(await $('#location-demo').isHidden(),true)
    assert.deepEqual(await counts(),cases.shared[2])
    const report = await v1()
    if (old) assert.deepEqual(report,old)
    const evidence = await anon()
    const {kind,groups,unmatched,noDigest,incomplete,...rest} = evidence
    assert.equal(kind,'location-review')
    assert.deepEqual(rest,report)
    assert.equal(groups.length,1)
    const category = id=>report.issues.find(issue=>issue.id===id).category
    assert.deepEqual(groups[0].sources.map(category),['missing','damaged'])
    assert.deepEqual(groups[0].extras.map(category),['extra'])
    assert.deepEqual(unmatched.map(category),['missing'])
    assert.deepEqual(noDigest.map(category),['missing'])
    assert.deepEqual(incomplete,[])
    assert.equal(groups[0].incomplete,false)
    if (process.env.PREVIEW_DIR) {
      fs.writeFileSync(path.join(process.env.PREVIEW_DIR,'after-shared.json'),JSON.stringify(report,null,2))
      fs.writeFileSync(path.join(process.env.PREVIEW_DIR,'shared-locations.json'),JSON.stringify(evidence,null,2))
    }
    await shot(page,'after-shared')
    await $('.metric.damaged').click()
    await $('#rows .group-link').click()
    assert.equal(await page.evaluate(()=>document.activeElement.id),'location-panel')
    console.log('PASS two file choosers → shared / v1 + anonymous evidence',JSON.stringify({groups,unmatched,noDigest}))
    phase = 'abort optional digest, late completion and retry'
    await page.evaluate(()=>{
      const read = Blob.prototype.arrayBuffer
      Blob.prototype.arrayBuffer = function () {
        if (this.name==='涨落时刻.txt' && window.failRead) return Promise.reject(Error('SYNTHETIC_FAILURE'))
        if (this.name==='涨落时刻.txt' && !window.releaseRead) {
          return new Promise(resolve=>{
            window.releaseRead = () => resolve(read.call(this))
          })
        }
        return read.call(this)
      }
    })
    await pair('single')
    await page.waitForFunction(()=>!!window.releaseRead)
    await $('#cancel').click()
    await $('#demo').waitFor()
    await page.evaluate(()=>window.releaseRead())
    await pair('single')
    await $('#location-panel').waitFor()
    assert.match(await $('#location-body').innerText(),/涨落时刻/)
    assert.doesNotMatch(await $('#location-body').innerText(),/海岸信号/)
    assert.equal((await anon()).groups[0].sources.length,1)
    await pair('decoys')
    await $('#location-panel').waitFor()
    assert.deepEqual((await anon()).groups,[])
    assert.equal(await $('.location-path').count(),0)
    assert.match(await $('#rows').innerText(),/未找到同内容/)
    console.log('PASS cancel while hashing, discard stale work, retry, then select counterexample')
    phase = 'read failure'
    await page.evaluate(()=>{window.failRead=true})
    await pair('single')
    await $('#location-panel').waitFor()
    assert.match(await $('#location-summary').innerText(),/1 项读取不完整/)
    assert.deepEqual(await counts(),cases.single[2])
    assert.equal((await anon()).incomplete.length,1)
    await pair('spread')
    await $('#location-panel').waitFor()
    assert.match(await $('#location-body').innerText(),/可能还有其他候选/)
    assert.equal((await anon()).groups[0].incomplete,true)
    assert.doesNotMatch(await $('#results').innerText(),/SYNTHETIC_FAILURE/)
    console.log('PASS unreadable only candidate and unreadable peer / partial coverage visible and anonymous')
    phase = 'multiple groups and pagination'
    const large = path.join(temp,'many')
    fs.mkdirSync(large)
    const entries = []
    for (let i=0;i<10;i++) {
      entries.push({name:'A'+i,bytes:3,sha256:checksum('abc')})
      fs.writeFileSync(path.join(large,'copy'+i),'abc')
    }
    entries.push({name:'B'.repeat(500),bytes:4,sha256:checksum('abcd')})
    fs.writeFileSync(path.join(large,'manifest.json'),JSON.stringify({version:1,files:entries}))
    fs.writeFileSync(path.join(large,'other'),'abcd')
    await choose('#pick',large)
    await $('#location-nav').waitFor()
    await viewport(320)
    await fit()
    assert.equal(await $('.location-path').count(),16)
    await $('.location-side:first-child .location-pages button').last().click()
    assert.equal(await $('.location-path').count(),10)
    await $('#location-next').click()
    assert.equal(await $('.location-path').count(),2)
    await fit()
    assert.match(await $('#location-body').innerText(),/other/)
    await $('#location-prev').click()
    await $('#query').fill('BBBB')
    await $('#rows .group-link').click()
    assert.equal(await $('#location-page').innerText(),'2 / 2')
    await $('#pair-mode').click()
    await $('#pair-demo').waitFor()
    assert.equal(await $('.location-path').count(),0)
    assert.equal(await $('#location-panel').isHidden(),true)
    assert.equal((await download('#export','receipt-lens-report-comparison.json')).kind,'receipt-comparison')
    assert.deepEqual(fingerprint(),inputs)
    assert.deepEqual(errors,[])
    console.log('PASS many:many paging, long name, row jump, compare isolation')
    console.log('PASS unchanged names, mtimes and SHA-256 of',inputs.length,'inputs · 0 page errors · 0 external requests')
    await ctx.close()
  } finally { await browser.close() }
}
run().catch(e=>{
  console.error(phase,e.name,e.message.split('\n').slice(0,9).join(' ').replace(/\/(?:Users|Applications|private)\/\S+/g,'<local>'))
  process.exitCode = 1
}).finally(()=>fs.rmSync(temp,{recursive:true,force:true}))
