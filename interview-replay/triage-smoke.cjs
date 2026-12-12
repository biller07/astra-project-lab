// Optional local browser check. No default profile and no network.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
let stage='launch'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
  try{
    for(const width of [1360,390,320,280]){
      stage=width+' / entry'
      const page=await browser.newPage({viewport:{width,height:820},offline:true})
      const errors=[]
      page.on('pageerror',()=>errors.push('page error'))
      page.on('console',m=>{if(m.type()==='error') errors.push('console error')})
      page.on('request',r=>{if(!r.url().startsWith('file:')) errors.push('nonlocal request')})
      page.setDefaultTimeout(5000)
      const local=file=>pathToFileURL(join(__dirname,file)).href
      const key=k=>page.keyboard.press(k)
      const fits=async()=>{
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth ||
          [...document.querySelectorAll('main button,main code,#frame,#title')].some(el=>el.clientWidth && el.scrollWidth>el.clientWidth+1))
        assert(!overflow,'overflow')
      }
      const focused=id=>page.locator('#'+id).evaluate(el=>el===document.activeElement)
      await page.goto(local('index.html'))
      assert.equal(await page.locator('#triageLink').getAttribute('href'),'triage.html')
      if(width>=320) await fits()
      await page.goto(local('triage.html'))
      assert(await page.locator('#replay').isHidden())
      await fits()
      stage=width+' / keyboard selection'
      await page.focus('#lang')
      await key('Tab')
      assert(await focused('pick-queue'))
      await key('Enter')
      assert(await focused('title'))
      await key('Tab')
      assert(await focused('pick-ledger'))
      await key('Space')
      await key('Tab')
      assert(await focused('pick-hash'))
      await key('Enter')
      assert.equal(await page.locator('#checks p').count(),3)
      assert.equal(await page.locator('#log li').count(),0)
      await fits()
      for(let i=0;i<3;i++) await key('Tab')
      assert(await focused('pick-oneChanged'))
      await key('Enter')
      assert(await focused('title'))
      assert.equal(await page.locator('#log li').count(),9)
      assert.match(await page.locator('#verdict').textContent(),/一致/)
      stage=width+' / long hashes + English'
      await key('Tab')
      assert(await focused('summary'))
      await key('Enter')
      assert(await page.locator('#source').isVisible())
      await fits()
      await page.locator('#lang').press('Enter')
      await fits()
      stage=width+' / replay controls'
      await page.locator('#play').press('Enter')
      await page.waitForFunction(()=>Number(document.getElementById('cursor').value)>=1)
      await key('Space')
      await page.focus('#cursor')
      await key('Home')
      assert.match(await page.locator('#frame').textContent(),/enqueue/)
      await key('ArrowRight')
      assert.match(await page.locator('#frame').textContent(),/start/)
      await key('End')
      assert.match(await page.locator('#frame').textContent(),/inspect/)
      await fits()
      for(const expected of [/Multiple commits, current bytes match/,/One commit, current bytes match/]){
        await page.locator('#variant').press('Enter')
        await page.locator('#pick-hash').press('Space')
        await page.locator('#pick-ledger').press('Enter')
        await page.locator('#pick-oneSame').press('Space')
        assert.match(await page.locator('#observed').textContent(),expected)
        await fits()
      }
      await page.locator('#reset').press('Enter')
      assert.equal(await page.locator('#log li').count(),0)
      assert.deepEqual(errors,[])
      console.log('PASS '+width+'px · keyboard / 3 cases / long digests / playback / no overflow or remote requests')
      await page.close()
    }
  } finally {await browser.close()}
})().catch(error=>{
  console.error('FAIL '+stage+' · '+error.name+(error.code==='ERR_ASSERTION'?' · '+error.message.split('\n')[0]:''))
  process.exitCode=1
})
