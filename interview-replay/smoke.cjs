// Optional offline browser integration test. Uses an isolated temporary profile.
const {chromium} = require('playwright')
const {pathToFileURL} = require('node:url')
const {join} = require('node:path')
const assert = require('node:assert/strict')
const bank = require('./questions.js')
let stage = 'launch'
;(async () => {
  const browser = await chromium.launch({headless:true,channel:'chrome',args:['--disable-background-networking']})
  try {
    for (const width of [1360,768,390,320]) {
      stage = 'open '+width
      const page = await browser.newPage({viewport:{width,height:920},offline:true,acceptDownloads:true})
      const errors = []
      page.on('pageerror',()=>errors.push('page error'))
      page.on('console',m=>{if(m.type()==='error') errors.push('console error')})
      page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network request')})
      page.setDefaultTimeout(5500)
      await page.goto(pathToFileURL(join(__dirname,'index.html')).href)
      const text = s => page.locator(s).innerText()
      const click = s => page.locator(s).click()
      async function fits(){
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow')
      }
      stage = 'timer '+width
      assert.equal(await text('#time'),'02:00')
      if (width===1360) {
        await click('#toggle')
        await page.waitForFunction(()=>document.querySelector('#time').textContent!=='02:00')
        await click('#play')
        assert.equal(await text('#state'),'已暂停')
        assert.equal(await text('#before'),bank.auto[0].zh.before)
        await page.locator('#revision').waitFor({state:'visible'})
        assert.equal(await text('#after'),bank.auto[0].zh.after)
        await click('#reset')
      }
      await page.emulateMedia({reducedMotion:'reduce'})
      for (const [i,role] of ['auto','qa','ui'].entries()) {
        await page.locator('#roles button').nth(i).click()
        for(let j=0;j<3;j++){
          stage = role+' question '+(j+1)+' @ '+width
          await page.locator('#steps button').nth(j).click()
          assert.equal(await text('#topic'),bank[role][j].zh.title)
          assert.equal(await text('#time'),['02:00','03:00','05:00'][j])
          await click('summary')
          assert.equal(await text('#follow'),bank[role][j].zh.follow)
          await click('#play')
          assert.equal(await text('#after'),bank[role][j].zh.after)
          await fits()
          if (width===1360 && role==='auto' && j===1 && process.argv.includes('--preview')) {
            await page.screenshot({path:join(__dirname,'preview.png'),fullPage:true})
          }
          await click('#language')
          assert.equal(await text('#topic'),bank[role][j].en.title)
          await fits()
          await click('#language')
        }
      }
      stage = 'review and download '+width
      await page.locator('#list input').first().check()
      await click('#confirm')
      assert.equal(await text('#checked'),'已确认')
      const [file] = await Promise.all([page.waitForEvent('download'), click('#next')])
      assert.equal(file.suggestedFilename(),'replay-ui-zh.md')
      const chunks = []
      for await (const chunk of await file.createReadStream()) chunks.push(chunk)
      const content = Buffer.concat(chunks).toString()
      assert(content.includes('- [x] '+bank.ui[2].zh.checks[0]))
      assert(content.includes(bank.ui[2].zh.after))
      assert(!content.includes(bank.qa[0].zh.ask))
      await page.reload()
      assert.equal(await text('#note'),'本方向已确认 0 / 3')
      await page.locator('#roles button').last().click()
      await page.locator('#steps button').last().click()
      assert.equal(await page.locator('#list input:checked').count(),0)
      stage = 'lost ack drill '+width
      assert.equal(await page.locator('#caseLink').getAttribute('href'),'ack.html')
      await page.goto(pathToFileURL(join(__dirname,'ack.html')).href)
      await fits()
      assert(await page.locator('#evidence').isHidden())
      await click('#advance')
      assert(await page.locator('#advance').isDisabled())
      for (const row of await page.locator('.pick').all()) await row.locator('button').first().click()
      await click('#advance')
      assert.equal(await page.locator('.lane code').count(),16)
      await fits()
      await click('#advance')
      assert(await page.locator('#advance').isDisabled())
      await click('#lang')
      await fits()
      for (const [i,row] of (await page.locator('.pick').all()).entries())
        await row.locator('button').nth(i===3?1:0).click()
      await click('#advance')
      assert.equal(await page.locator('.result').count(),4)
      assert.match(await page.locator('.result').last().innerText(),/R1 Yes ×[\s\S]*R2 No ✓/)
      await fits()
      await click('#advance')
      await click('#demo')
      assert.match(await text('#resultTitle'),/Scripted/)
      await fits()
      stage = 'poison diagnosis by keyboard '+width
      await page.goto(pathToFileURL(join(__dirname,'poison.html')).href)
      const key = k=>page.keyboard.press(k)
      await fits()
      assert(await page.locator('#inspect').isHidden())
      await page.focus('#pick0')
      for (let i=0;i<4;i++) {
        assert.equal(await page.evaluate(()=>document.activeElement.id),'pick'+i,'prediction focus '+i)
        await key('ArrowDown')
        // On macOS the first arrow can open a native popup instead of selecting.
        if (await page.inputValue('#pick'+i)==='') {
          await key('Escape')
          await page.locator('#pick'+i).selectOption({index:1})
        }
        assert.notEqual(await page.inputValue('#pick'+i),'','prediction value '+i)
        await key('Tab')
      }
      assert(await page.locator('#lock').isEnabled(),'lock control should be enabled')
      assert.equal(await page.evaluate(()=>document.activeElement.id),'lock','lock focus')
      await key('Enter')
      assert.equal(await page.evaluate(()=>document.activeElement.id),'reviewTitle','review heading focus')
      await fits()
      for (let i=0;i<3;i++) await key('Tab')
      await key('Enter')
      assert.equal(await page.evaluate(()=>document.activeElement.id),'cursor','time slider focus')
      assert.match(await text('#event'),/9s · fail/)
      await key('ArrowRight')
      assert.match(await text('#event'),/9s · dead/)
      await key('Home')
      assert.match(await text('#event'),/0s · enqueue/)
      await key('End')
      assert.match(await text('#event'),/9s · dead/)
      await page.locator('#answers button').last().press('Enter')
      assert.match(await text('#state'),/仍待重试/)
      await fits()
      await page.locator('#lang').press('Enter')
      await fits()
      await page.locator('#reset').press('Enter')
      assert(await page.locator('#pick0').evaluate(el=>el===document.activeElement))
      assert.equal(await page.locator('#pick0').inputValue(),'')
      await fits()
      assert.deepEqual(errors,[])
      console.log('PASS '+width+'px | 9 questions × zh/en, lost ack and poison drills, self-review, Markdown download, reload, no HTTP(S) or page errors')
      await page.close()
    }
  } finally { await browser.close() }
})().catch(e=>{
  console.error('FAIL '+stage+' · '+e.name+(e.code==='ERR_ASSERTION'?' · '+e.message.split('\n')[0]:''))
  process.exitCode = 1
})
