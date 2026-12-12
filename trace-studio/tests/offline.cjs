// Optional browser smoke test. Use locally installed Playwright and Chrome.
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const {pathToFileURL} = require('node:url')
const path = require('node:path')
const fs = require('node:fs')
const root = path.resolve(__dirname,'..')
const url = file => pathToFileURL(path.join(root,file)).href
const out = process.env.EVIDENCE
const snap = async (page,name) => {
  if (out) await page.screenshot({path:path.join(out,name+'.png'),fullPage:!name.startsWith('trace-mobile')})
}
async function run() {
  const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,
    args:['--disable-background-networking','--disable-sync','--disable-component-update']})
  try {
    const context = await browser.newContext({offline:true,viewport:{width:1440,height:960}})
    const page = await context.newPage()
    page.setDefaultTimeout(4000)
    const problems = []
    page.on('pageerror',e => problems.push(e.name))
    page.on('request',r => { if (/^https?:/.test(r.url())) problems.push('network request') })
    await page.goto(url('index.html'))
    const text = selector => page.locator(selector).innerText()
    const click = selector => page.locator(selector).click()
    assert.match(await text('#source'),/合成/)
    assert.equal(await text('#fixed'),'2')
    assert.equal(await text('#delta'),'↓ 25%')
    assert.equal(await page.locator('#body tr').count(),5)
    await snap(page,'trace')
    await click('#filter')
    assert.equal(await page.locator('#body tr').count(),2)
    await click('[data-time="0"]')
    assert.equal(await page.locator('.track:last-child').first().isVisible(),false)
    await click('#play')
    await page.waitForFunction(()=>Number(document.getElementById('scrub').value)>100)
    await click('#play')
    assert.equal(await page.locator('#play').getAttribute('aria-label'),'播放')
    await click('[data-time="5000"]')
    await page.selectOption('#speed','2')
    await click('#play')
    await page.waitForFunction(()=>Number(document.getElementById('scrub').value)===8000)
    const [download] = await Promise.all([page.waitForEvent('download'),click('#export')])
    assert.equal(download.suggestedFilename(),'trace-synthetic.svg')
    const file = await download.path()
    const svg = fs.readFileSync(file,'utf8')
    assert.match(svg,/合成示例数据/)
    assert.match(svg,/1264 ms/)
    if (out) fs.writeFileSync(path.join(out,'trace-demo.svg'),svg)
    const player = await context.newPage()
    player.on('pageerror',e=>problems.push(e.name))
    await player.goto('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg))
    const frames = await player.evaluate(() => {
      const doc = document.documentElement
      doc.pauseAnimations()
      const el = doc.querySelector('g')
      return [1,6,9,6].map(t => {doc.setCurrentTime(t);return Number(getComputedStyle(el).opacity)})
    })
    assert.deepEqual(frames,[0,1,0,1])
    if (out) {
      await player.goto('about:blank')
      await player.setViewportSize({width:1280,height:720})
      await player.setContent('<body style="margin:0">'+svg.slice(svg.indexOf('<svg'))+'</body>')
      await player.evaluate(() => {
        const graphic = document.querySelector('svg')
        graphic.pauseAnimations()
        graphic.setCurrentTime(6)
      })
      await snap(player,'trace-export')
    }
    await player.close()
    await click('#import')
    await page.fill('#json','{}')
    await click('#apply')
    assert.match(await text('#error'),/version/)
    const pair = {before:{version:'A',cases:[{name:'<script>&',ok:true,ms:0}]},
      after:{version:'B',cases:[{name:'<script>&',ok:false,ms:3}]}}
    await page.setInputFiles('#file',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(pair))})
    await page.waitForFunction(()=>document.getElementById('json').value.includes('script'))
    await click('#apply')
    assert.equal(await text('#source'),'自定义数据')
    assert.equal(await text('#broken'),'1')
    assert.equal(await text('#totals'),'—')
    assert.equal(await text('.case'),'<script>&')
    await click('#restore')
    await page.waitForSelector('#notice',{state:'hidden'})
    await page.selectOption('#speed','1')
    for (const width of [1024,768,390,320]) {
      await page.setViewportSize({width,height:844})
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
      if (width===390) {
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
        await snap(page,'trace-mobile')
        await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
        await snap(page,'trace-mobile-details')
      }
    }
    assert.deepEqual(problems,[])
    console.log('Trace Studio • offline browser OK (controls, SVG playback, import, layout)')
  } finally { await browser.close() }
}
run().catch(e=>{
  console.error(String(e.message).replace(/(?:file:\/\/)?\/[^\s]+\//g,'…/').slice(0,420))
  process.exitCode=1
})
