// Optional offline browser test. No persistent profile or live network.
const {chromium} = require('playwright')
const {pathToFileURL} = require('node:url')
const {join} = require('node:path')
const assert = require('node:assert/strict')
const engine = require('./engine.js')
const align = require('./timeline.js')
let stage = 'launch'
;(async()=>{
  const browser = await chromium.launch({headless:true,channel:'chrome',args:['--disable-background-networking']})
  try {
    for (const width of [1360,768,390,320]) {
      stage = 'open '+width
      const page = await browser.newPage({viewport:{width,height:950},offline:true})
      const errors = []
      page.on('pageerror',()=>errors.push('page error'))
      page.on('console',m=>{if(m.type()==='error')errors.push('console error')})
      page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network request')})
      page.setDefaultTimeout(5500)
      await page.goto(pathToFileURL(join(__dirname,'index.html')).href)
      const click = s => page.locator(s).click()
      const value = () => page.locator('#scrub').inputValue()
      stage = 'play '+width
      await page.selectOption('#speed','2')
      await click('#play')
      await page.waitForFunction(()=>+document.querySelector('#scrub').value>=1)
      await click('#play')
      const at = await value()
      await page.waitForTimeout(600)
      assert.equal(await value(),at)
      await click('#home')
      assert.equal(await value(),'0')
      await click('#next')
      assert.equal(await value(),'1')
      await click('#prev')
      assert.equal(await value(),'0')
      await click('#history summary')
      for(const id of ['timeout','poison','duplicate']) {
        stage = 'compare '+id+' @ '+width
        await click('[data-case="'+id+'"]')
        const a = engine.run(id,false), b = engine.run(id,true), frames = align(a,b)
        assert.equal(await page.locator('#rows button').count(),frames.length)
        for (const key of Object.keys(a.stats)) {
          const counts = await page.locator('[data-field="'+key+'"] strong span').allTextContents()
          assert.deepEqual(counts,[a.stats[key],b.stats[key]].map(String))
        }
        await click('#end')
        assert.equal(await value(),String(frames.length-1))
        assert(await page.locator('#end').isDisabled())
        await page.locator('#rows button').nth(2).click()
        assert.equal(await value(),'2')
        const states = await page.evaluate(() => {
          const control = document.querySelector('#scrub'), out=[]
          for (let i=0;i<=Number(control.max);i++){
            control.value = i
            control.dispatchEvent(new Event('input',{bubbles:true}))
            out.push({
              fits:document.documentElement.scrollWidth<=innerWidth,
              events:[...document.querySelectorAll('article')].map(lane=>[
                lane.dataset.kind,lane.querySelector('.detail').textContent,lane.querySelector('.running').textContent
              ])
            })
          }
          return out
        })
        assert.equal(states.length,frames.length)
        states.forEach((state,i) => {
          assert(state.fits,'horizontal overflow')
          assert.deepEqual(state.events,frames[i].events.map(e=>[e.kind,e.detail,'尝试 '+e.stats.attempts+'　写入 '+e.stats.applied]))
        })
        if(width===1360 && id==='timeout' && process.argv.includes('--preview')) {
          await click('#prev')
          await click('#history summary')
          await page.waitForTimeout(450)
          await page.screenshot({path:join(__dirname,'preview.png'),fullPage:true})
          await click('#history summary')
        }
      }
      await click('#play')
      assert.equal(await value(),'0')
      await click('[data-case="timeout"]')
      assert.deepEqual(errors,[])
      console.log('PASS '+width+'px | 49 paired steps, counters, play/pause, navigation, no HTTP(S) or page errors')
      await page.close()
    }
  } finally { await browser.close() }
})().catch(e=>{
  console.error('FAIL '+stage+' · '+e.name+(e.code==='ERR_ASSERTION'?' · '+e.message.split('\n')[0]:''))
  process.exitCode=1
})
