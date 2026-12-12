// Requires Playwright and a local Chrome. Uses a fresh offline browser context.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try {
  for(const width of [1360,390]){
   const p=await browser.newPage({viewport:{width,height:840},offline:true})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('requestfailed',r=>{if(!r.url().endsWith('.mp4'))errors.push(r.url().split('/').pop())})
   p.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status())})
   await p.goto(pathToFileURL(path.join(__dirname,'index.html')).href)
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
    if(errors.length)console.log(name,errors)
   }
   assert.deepEqual(errors,[])
   console.log(width,'OK: eight offline pages, five filters, video playback')
   await p.close()
  }
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
