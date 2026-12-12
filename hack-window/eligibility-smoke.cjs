// Optional real-browser regression. Existing Playwright and Chrome, offline only.
'use strict'
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const cases=require('./fixtures/eligibility/rules.json')
const keys=['solo','remote','free','ai','proxy','declaration']
const bounds=['缺少代理许可','明确禁止代办','条件未定，暂停代办','代理条款冲突','不可代作本人声明','规则允许，仍须本人授权']
const entry=pathToFileURL(join(__dirname,'index.html')).href
const local=pathToFileURL(join(__dirname,'eligibility.html')).href
const labels={yes:'是',no:'否',unknown:'未说明',conflict:'有冲突'}
function expected(item,key) {
  const terms=item.terms.filter(t=>Object.hasOwn(t.facts,key))
  const facts=new Set(terms.map(t=>t.facts[key]).filter(x=>typeof x==='boolean'))
  const choice=facts.size>1?'conflict':facts.has(true)?'yes':facts.has(false)?'no':'unknown'
  return {terms,choice}
}
async function layout(p) {
  const failures=await p.evaluate(()=>{
    const issues=[]
    if (document.documentElement.scrollWidth>innerWidth) issues.push('page overflow')
    for(const el of document.querySelectorAll('button,select,a')){
      if (!el.getClientRects().length) continue
      const r=el.getBoundingClientRect()
      if(r.left<-.5||r.right>innerWidth+.5||el.scrollWidth>el.clientWidth+1) issues.push(el.id||el.innerText)
    }
    return issues
  })
  assert.deepEqual(failures,[])
}
async function run(browser,width,height){
  const ctx=await browser.newContext({viewport:{width,height},offline:true,serviceWorkers:'block',
    acceptDownloads:false,reducedMotion:'reduce',locale:'zh-CN'})
  const p=await ctx.newPage()
  p.setDefaultTimeout(5000)
  const issues=[]
  p.on('request',req=>{if(!req.url().startsWith('file:'))issues.push('external request')})
  p.on('pageerror',e=>issues.push(e.message))
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text().slice(0,100))})
  p.on('popup',()=>issues.push('popup'))
  p.on('download',()=>issues.push('download'))
  const loc=s=>p.locator(s)
  const enter=s=>loc(s).press('Enter')
  const active=async s=>assert.ok(await loc(s).evaluate(el=>el===document.activeElement),s)
  const summary=()=>loc('#paths strong').allTextContents()
  await p.goto(entry)
  await enter('a[href="eligibility.html"]')
  await p.waitForURL(local)
  assert.equal(await loc('#events button').count(),6)
  await layout(p)
  await loc('#pick-solo').selectOption('no')
  await loc('#events button').nth(1).press('Enter')
  assert.equal(await loc('#pick-solo').inputValue(),'')
  await loc('#events button').first().press('Enter')
  assert.equal(await loc('#pick-solo').inputValue(),'no')
  let citations=0,fields=0
  for(const [i,item] of cases.entries()){
    assert.equal(await loc('#events [aria-current=step] strong').innerText(),item.title)
    assert.ok(await loc('#outcome').isHidden())
    assert.equal(await loc('.answer').count(),0)
    const answers=keys.map(k=>expected(item,k))
    for(const [j,k] of keys.entries()){
      // Mix correct choices and deliberate mistakes, even for an unknown rule.
      const target=answers[j].choice
      const choice=j%2?target:target==='yes'?'no':'yes'
      await loc('#pick-'+k).selectOption(choice)
      assert.equal(await loc('#review').isDisabled(),j<5)
    }
    await enter('#review')
    await active('#decision')
    await layout(p)
    assert.equal(await loc('select:disabled').count(),6)
    const shown=await summary()
    assert.equal(shown[2],bounds[i])
    assert.equal(shown[0],i===3?'时间待核':'报名时限内')
    await enter('#original')
    assert.deepEqual(await summary(),[i===0?'报名已截止':'报名时限内',...shown.slice(1)])
    await enter('#updated')
    assert.deepEqual(await summary(),shown)
    if (i===0) assert.match(await loc('#deadline').innerText(),/17:00/)
    if (i===3) assert.match(await loc('#time-source').innerText(),/N32.*时区/)
    for(const [j,{terms,choice}] of answers.entries()){
      const answer=loc('.answer').nth(j)
      fields++
      assert.equal(await answer.locator('strong').innerText(),(j%2?'一致 · ':'再看 · ')+labels[choice])
      const refs=answer.locator('button')
      assert.deepEqual(await refs.allTextContents(),terms.map(t=>t.ref))
      if(!terms.length) assert.match(await answer.innerText(),/公告未覆盖/)
      for(const [k,term] of terms.entries()){
        const trigger=refs.nth(k)
        await trigger.press('Enter')
        const target=loc('#terms li:focus')
        assert.equal(await target.locator('b').innerText(),term.ref)
        assert.equal(await target.locator('p').innerText(),term.text)
        assert.equal(await loc('#terms button:visible').count(),1)
        await p.keyboard.press('Tab')
        assert.equal(await loc('#terms button:focus').innerText(),'返回第 '+(j+1)+' 项')
        await p.keyboard.press('Enter')
        assert.ok(await trigger.evaluate(el=>el===document.activeElement&&el.getBoundingClientRect().top<innerHeight&&el.getBoundingClientRect().bottom>0))
        assert.equal(await loc('#terms button:visible').count(),0)
        citations++
      }
    }
    assert.equal(await loc('#comparison').isVisible(),i===5)
    await enter('#next')
    await active(i===5?'#recap':'#name')
  }
  assert.equal(fields,36)
  assert.equal(citations,37)
  assert.equal(await loc('#summary-list li').count(),6)
  assert.match(await loc('#totals').innerText(),/5 场.*5 场/)
  await layout(p)
  await loc('#summary-list button').nth(3).press('Enter')
  await enter('#reset')
  await active('#pick-solo')
  assert.equal(await loc('#events .done').count(),5)
  assert.ok(await loc('#comparison').isHidden())
  assert.equal(await loc('#checks select:enabled').count(),6)
  assert.deepEqual(await loc('#checks select').evaluateAll(a=>a.map(el=>el.value)),Array(6).fill(''))
  await p.reload()
  assert.equal(await loc('#events .done').count(),0)
  assert.ok(await loc('#review').isDisabled())
  assert.deepEqual(issues,[])
  await ctx.close()
  console.log(width+'px · 6 cases · 36 answers · 37 keyboard round trips · schedule, layout, reset and reload OK')
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,
    args:['--disable-background-networking','--disable-sync','--disable-extensions']})
  try{
    for(const [w,h] of [[1280,820],[768,940],[390,844],[320,568]]) await run(browser,w,h)
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
