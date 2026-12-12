// Requires Playwright and a local Chrome. Uses a fresh offline browser context.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {readFileSync}=require('node:fs')
const {replay,sample}=require('./arch-studio/precision.cjs')
async function capture(page,button){
 const [download]=await Promise.all([page.waitForEvent('download'),page.click(button)])
 return readFileSync(await download.path())
}
async function exercise(p,name){
 switch(name){
  case 'receipt-lens':
   await p.click('#pair-mode')
   await p.click('#legacy')
   assert.equal(await p.getAttribute('#legacy','aria-pressed'),'true')
   await p.click('#with-hashes')
   break
  case 'arch-studio': {
   await p.click('#sample')
   assert.equal(await p.inputValue('#explode'),'45')
   await p.click('#exports summary')
   const obj=await capture(p,'#obj')
   const measured=replay(sample,obj.toString())
   assert.equal(measured.vertices,156)
   assert(measured.max.worldM<=measured.tolerance.worldM)
   console.log('45% OBJ vs reference grid, maximum vertex delta (m)',measured.max.worldM)
   await p.emulateMedia({reducedMotion:'reduce'})
   await p.waitForFunction(()=>document.querySelector('#playText').textContent.includes('逐步'))
   await p.click('#play')
   assert.equal(await p.inputValue('#explode'),'20')
   await p.emulateMedia({reducedMotion:'no-preference'})
   break
  }
  case 'deadline-lab': {
   const scores=()=>p.locator('.scores .ratio,.scores .guess').allTextContents()
   await p.click('#revisions')
   assert.deepEqual((await scores()).map(s=>s.replace(/\s/g,'')),['9/16','2/6','16/16','0/6'])
   await p.click('#next-guess')
   await p.click('#original')
   assert.deepEqual((await scores()).map(s=>s.replace(/\s/g,'')),['6/16','6/9','16/16','0/9'])
   break
  }
  case 'interview-replay':
   await p.goto(new URL(await p.getAttribute('#caseLink','href'),p.url()).href)
   await p.click('#demo')
   assert(await p.isVisible('#outcome'))
   assert(await p.isVisible('#evidence'))
   break
  case 'route-race': {
   const buffer=await capture(p,'#exportReplay')
   assert.deepEqual(buffer,readFileSync(path.join(__dirname,'route-race/examples/replay.json')))
   await p.goto(pathToFileURL(path.join(__dirname,'trace-studio/index.html')).href)
   await p.click('#import')
   await p.setInputFiles('#file',{buffer,name:'route.json',mimeType:'application/json'})
   await p.waitForFunction(()=>document.querySelector('#json').value.includes('route-race/replay-v1'))
   await p.click('#apply')
   await p.waitForSelector('#routePanel')
   await p.click('#rStart')
   await p.click('#rNext')
   assert.equal(await p.inputValue('#rRound'),'1')
   break
  }
 }
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try {
  for(const width of [1360,390,320]){
   const p=await browser.newPage({viewport:{width,height:840},offline:true})
   p.setDefaultTimeout(7000)
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('requestfailed',r=>{if(!r.url().endsWith('.mp4'))errors.push(r.url().split('/').pop())})
   p.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status())})
   await p.goto(pathToFileURL(path.join(__dirname,'index.html')).href)
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   assert.equal(await p.locator('.row').count(),10)
   if (process.env.EVIDENCE)await p.screenshot({path:path.join(process.env.EVIDENCE,'home-'+width+'.png'),fullPage:true})
   await p.locator('video').evaluate(async v=>{v.muted=true;await v.play();v.pause();if(Math.abs(v.duration-28)>.1)throw Error('Unexpected video duration')})
   const links=await p.locator('.row').evaluateAll(a=>a.map(el=>el.href).filter(l=>l.startsWith('file:')))
   assert.equal(links.length,8)
   for(let i=1;i<=5;i++){
    await p.locator('nav button').nth(i).click()
    assert.equal(await p.locator('.row').count(),2)
   }
   for(const link of links){
    await p.goto(link)
    await p.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
    const name=link.split('/').at(-2)
    const extra=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    if(extra>1)errors.push(name+' overflow '+extra)
    if(process.env.EVIDENCE)await p.screenshot({path:path.join(process.env.EVIDENCE,name+'-'+width+'.png')})
    await exercise(p,name)
    const after=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    if(after>1)errors.push(name+' after interaction overflow '+after)
    if(errors.length)console.log(name,errors)
   }
   assert.deepEqual(errors,[])
   console.log(width,'OK: gallery, eight apps, receipt evidence, OBJ, deadlines, interview and replay transfer')
   await p.close()
  }
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
