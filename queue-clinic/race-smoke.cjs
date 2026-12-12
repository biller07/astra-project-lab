// Optional Playwright and Chrome. Temporary profile and synthetic downloads only.
'use strict'
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const { spawnSync } = require('node:child_process')
const { replay, schedules, cuts, policies } = require('./race.js')
const local = file => pathToFileURL(join(__dirname,file)).href
let stage = 'launch'

async function check(browser,width) {
  const page = await browser.newPage({viewport:{width,height:890},offline:true,acceptDownloads:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  const errors=[]
  page.on('pageerror',()=>errors.push('page error'))
  page.on('console',m=>{if(m.type()==='error') errors.push('console error')})
  page.on('request',r=>{if(!/^(file|blob):/.test(r.url())) errors.push('external request')})
  const enter = s=>page.locator(s).press('Enter')
  const selected = ()=>page.locator('#order').inputValue()
  const fits = async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
    [...document.querySelectorAll('button,table,main code,select')].every(e=>!e.clientWidth||e.scrollWidth<=e.clientWidth+1)),'layout overflow')
  try {
    stage=width+' · local links'
    await page.goto(local('index.html'))
    await fits()
    await enter('#race-link')
    await page.waitForURL(local('race.html'))
    assert.equal(await selected(),'ABABAB')
    assert.equal(await page.locator('#order option').count(),20)
    assert(await page.locator('#save').isDisabled())
    await fits()
    stage=width+' · keyboard and branch'
    await enter('[data-order="AAABBB"]')
    await enter('#takeA')
    await page.keyboard.press('Tab')
    assert(await page.locator('#takeB').evaluate(el=>document.activeElement===el))
    await page.keyboard.press('Space')
    assert.equal(await selected(),'ABAABB')
    assert.equal(await page.locator('#events tr').count(),2)
    await enter('#back')
    await enter('#takeA')
    assert.equal(await selected(),'AABABB')
    await enter('#end')
    await enter('#track button:nth-child(2)')
    assert.equal(await page.locator('#events tr').count(),2)
    assert(await page.locator('#save').isDisabled())
    await enter('#home')
    assert(await page.locator('#back').isDisabled())
    await enter('#next')
    assert.equal(await page.locator('#events tr').count(),1)
    await enter('#home')
    const expected='BBAABA'
    for(const actor of expected) await enter('#take'+actor)
    assert.equal(await selected(),expected)
    assert(await page.locator('#takeA').isDisabled())
    assert(await page.locator('#takeB').isDisabled())

    stage=width+' · compare 60 schedules and cuts'
    const actual=await page.evaluate(()=>{
      const el=id=>document.getElementById(id)
      const results=[]
      for(const order of el('order').options) {
        for(const cut of el('cut').options) {
          el('order').value=order.value
          el('cut').value=cut.value
          el('cut').dispatchEvent(new Event('change'))
          if (!el('save').disabled || el('events').rows.length) throw Error('not reset')
          const frames=[]
          for(let i=0;i<6;i++) {
            el('next').click()
            const stats=Array.from(el('statsBody').rows).slice(1).map(r=>Array.from(r.cells).slice(1).map(c=>c.textContent))
            if (el('events').rows.length!==i+1 || el('save').disabled!==(i!==5)) throw Error('wrong cursor')
            if (document.documentElement.scrollWidth>innerWidth) throw Error('overflow')
            frames.push([el('requests').textContent,stats])
          }
          results.push({order:order.value,cut:cut.value,frames})
        }
      }
      return results
    })
    assert.deepEqual(actual.map(r=>[r.order,r.cut]),schedules.flatMap(o=>cuts.map(c=>[o,c])))
    for(const {order,cut,frames} of actual){
      const {traces}=replay(order,cut)
      frames.forEach(([n,rows],i)=>{
        const states=policies.map(p=>traces[p][i])
        assert.equal(n,'已接收 '+states[0].requests+' / 2 份请求')
        assert.deepEqual(rows,[
          states.map(e=>e.markers.join('、')||'—'),
          states.map(e=>e.commits.length ? e.commits.length+' 笔 · '+e.commits.join('、') : '0 笔'),
          states.map(e=>String(e.conflicts)),
          states.map(e=>String(e.acknowledgements.length)),
          states.map(e=>String(e.acknowledgements.filter(a=>a.duplicate).length))
        ])
      })
    }

    stage=width+' · JSON and SQLite'
    await page.selectOption('#cut','A')
    await enter('[data-order="ABABAB"]')
    await enter('#end')
    for(const summary of await page.locator('summary').all()) await summary.press('Enter')
    await fits()
    const [download]=await Promise.all([page.waitForEvent('download'),enter('#save')])
    assert.equal(download.suggestedFilename(),'race-ABABAB-A.json')
    const chunks=[]
    for await(const chunk of await download.createReadStream()) chunks.push(chunk)
    const bytes=Buffer.concat(chunks)
    assert.equal(bytes.toString('utf8'),JSON.stringify(replay('ABABAB','A'))+'\n')
    const checked=spawnSync('python3',['-B','race_check.py','--verify'],{cwd:__dirname,input:bytes,timeout:8000})
    assert.equal(checked.status,0)
    await page.reload()
    assert.equal(await page.locator('#cut').inputValue(),'none')
    assert.equal(await page.locator('#events tr').count(),0)
    await enter('.brand')
    await page.waitForURL(local('index.html'))
    await enter('#commit-link')
    await page.waitForURL(local('commit.html'))
    assert(await page.locator('#predict').isVisible())
    assert.deepEqual(errors,[])
    console.log('PASS '+width+'px · keyboard branch, 360 frames, 1080 strategy steps, export → SQLite, offline links, no overflow')
  } finally {await page.close()}
}
;(async()=>{
  const browser=await chromium.launch({headless:true,channel:'chrome',args:['--disable-background-networking']})
  try {
    for(const width of [1360,768,390,320])await check(browser,width)
  } finally {await browser.close()}
})().catch(err=>{
  console.error('FAIL '+stage+' · '+err.name+(err.code==='ERR_ASSERTION'?
    ' · '+err.message.split('\n')[0]+' · '+err.stack.match(/race-smoke.cjs:(\d+)/)?.[1]:''))
  process.exitCode=1
})
