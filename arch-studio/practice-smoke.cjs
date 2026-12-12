// Optional acceptance run. Requires an existing local Playwright and Chrome.
// No download of dependencies, no sign-in and no persistent browser profile.
'use strict'
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
let browser, stage='launch'
async function bytes(page,activate) {
  const [download]=await Promise.all([page.waitForEvent('download'),activate()])
  const chunks=[]
  for await (const chunk of await download.createReadStream()) chunks.push(chunk)
  return Buffer.concat(chunks)
}
async function main(){
  const {chromium}=require('playwright')
  browser=await chromium.launch({
    channel:'chrome',headless:true,timeout:8000,
    args:['--disable-background-networking','--disable-sync','--disable-extensions',
      '--disable-component-update','--no-first-run','--no-default-browser-check',
      '--disable-breakpad','--disable-crash-reporter','--host-resolver-rules=MAP * ~NOTFOUND']
  })
  stage='load'
  for(const [width,height] of [[320,568],[390,844],[768,1024],[1280,800]]){
    // Start each viewport with a fresh page, download history and focus order.
    const errors=[]
    const context=await browser.newContext({offline:true,acceptDownloads:true,reducedMotion:'reduce'})
    const page=await context.newPage()
    page.setDefaultTimeout(3500)
    page.on('pageerror',()=>errors.push(1))
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('remote')})
    await page.goto(pathToFileURL(path.resolve(__dirname,'index.html')).href)
    const el=id=>page.locator('#'+id)
    const active=()=>page.evaluate(()=>document.activeElement.id)
    const press=key=>page.keyboard.press(key)
    const names=['无故障','轴向错误','尺度错误','面绕序错误','面退化']
    stage='viewport '+width
    await page.setViewportSize({width,height})
    await el('sample').click()
    await page.locator('#exports summary').click()
    const original=await bytes(page,()=>el('obj').click())
    await el('practice').focus()
    await press('Enter')
    const seen=new Set()
    for(let step=0;step<5;step++){
      stage='prompt '+width+' #'+(step+1)
      assert.equal(await active(),'practiceTitle')
      assert(await el('practiceResult').isHidden())
      assert(await el('confirmGuess').isDisabled())
      const dialog=el('practiceDialog')
      const state=await dialog.evaluate(d=>({
        overflow:d.scrollWidth-d.clientWidth,
        pageOverflow:document.documentElement.scrollWidth-innerWidth,
        checked:d.querySelectorAll('input:checked').length,
        hinted:d.querySelectorAll('[data-state],input[checked]').length,
        tooSmall:[...d.querySelectorAll('.options label,.practice-actions button:not([hidden])')].some(n=>n.getBoundingClientRect().height<44),
        markup:d.querySelector('#practicePlot').innerHTML
      }))
      if (!(state.overflow<=1 && state.pageOverflow<=1 && !state.checked && !state.hinted && !state.tooSmall)){
        console.log({...state,markup:null},await dialog.locator('.options label,.practice-actions button:not([hidden])').evaluateAll(els=>els.map(el=>[el.textContent,el.offsetWidth,el.offsetHeight])))
      }
      assert(state.overflow<=1 && state.pageOverflow<=1 && !state.checked && !state.hinted && !state.tooSmall)
      assert.doesNotMatch(state.markup,/a5311d|ffa58a|×|<polyline/)
      const vals=await dialog.locator('tbody tr').evaluateAll(rows=>rows.map(r=>[...r.querySelectorAll('td')].map(c=>c.textContent)))
      const actual=vals[0][0]!==vals[0][1]?1:vals[1][0]!==vals[1][1]?2:Number(vals[3][1])===0?4:vals[2][0]!==vals[2][1]?3:0
      seen.add(actual)
      await press('Tab')
      assert.equal(await active(),'pick0')
      await press('Space')
      await press('5')
      assert.equal(await active(),'pick4')
      await press('1')
      assert.equal(await active(),'pick0')
      for(let n=0;n<(actual+1)%5;n++) await press('ArrowRight')
      assert(await el('pick'+((actual+1)%5)).isChecked())
      assert(await el('practiceResult').isHidden())
      await press('Tab')
      assert.equal(await active(),'confirmGuess')
      await press('Enter')
      stage='answer '+width+' #'+(step+1)
      assert.equal(await active(),'practiceVerdict')
      assert((await el('practiceVerdict').textContent()).includes('正确答案是“'+names[actual]+'”'))
      assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1))
      assert(await el('nextQuestion').evaluate(b=>b.getBoundingClientRect().height>=44))
      await press('Tab')
      assert.equal(await active(),'nextQuestion')
      await press('Tab')
      assert.equal(await active(),'saveOriginal')
      assert(original.equals(await bytes(page,()=>press('Enter'))))
      await press('Shift+Tab')
      assert.equal(await active(),'nextQuestion')
      await press('Space')
    }
    assert.equal(seen.size,5)
    assert.equal(await active(),'practiceTitle')
    await press('Escape')
    await el('practiceDialog').waitFor({state:'hidden'})
    assert.equal(await active(),'practice')
    console.log('Browser OK',width,height,'5 cases, keyboard, fit, original bytes')
    assert.equal(errors.length,0)
    await context.close()
  }
}
main().catch(error=>{
  console.error(stage==='launch'?'SKIP: existing offline Chrome launch unavailable':'FAILED: '+stage+' '+error.name)
  process.exitCode=stage==='launch'?77:1
}).finally(async()=>{
  await browser?.close()
})
