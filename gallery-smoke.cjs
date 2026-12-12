// Requires Playwright and a local Chrome. Uses a fresh offline browser context.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {readFileSync}=require('node:fs')
const {replay,sample}=require('./arch-studio/precision.cjs')
const {inspect}=require('./arch-studio/mesh-check.js')
async function predictions(p,width){
 const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 const choose=async i=>p.locator('#answers button').nth(i).press('Enter')
 const advance=async()=>p.locator('#advance').press('Enter')
 await p.locator('#predict').press('Enter')
 await p.waitForSelector('#practice')
 assert(await p.isHidden('#player'))
 assert(await p.isHidden('#review'))
 assert.equal(await p.inputValue('#scrub'),'0')
 await p.keyboard.press('ArrowRight')
 assert.equal(await p.inputValue('#scrub'),'0')
 for(const [i,correct] of [1,2,0].entries()){
  await fits()
  assert.equal(await p.evaluate(()=>document.activeElement.id),'prompt')
  if(process.env.EVIDENCE && i===0)await p.screenshot({path:path.join(process.env.EVIDENCE,'question-'+width+'.png')})
  await choose(correct)
  await fits()
  assert.match(await p.innerText('#prompt'),/^判断正确/)
  assert(await p.isHidden('#answers'))
  assert.match(await p.innerText('#evidence'),new RegExp('变化后 · 第 '+(229+192*i)+' 帧'))
  await p.locator('#compare').press('Space')
  assert.match(await p.innerText('#evidence'),new RegExp('变化前 · 第 '+(133+192*i)+' 帧'))
  if(process.env.EVIDENCE && i===2)await p.screenshot({path:path.join(process.env.EVIDENCE,'review-'+width+'.png'),fullPage:true})
  await advance()
 }
 assert.match(await p.innerText('#prompt'),/3 \/ 3/)
 await p.locator('#again').press('Enter')
 for(const index of [0,1,2]){
  await choose(index)
  assert.match(await p.innerText('#prompt'),/^再看证据/)
  await advance()
 }
 assert.match(await p.innerText('#prompt'),/0 \/ 3/)
 assert.equal(await p.locator('#recap li').count(),3)
 await p.locator('#leave').press('Enter')
 await p.waitForSelector('#player')
 assert.equal(await p.locator('#recap li').count(),0)
 await p.goBack()
 await p.waitForSelector('#practice')
 assert(await p.isHidden('#review'))
 assert.match(await p.innerText('#step'),/^01 /)
 await p.goBack()
 await p.waitForSelector('#catalog')
 console.log(width,'OK: prediction questions, frame pairs, restart, replay and browser history')
}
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
   const audit=inspect(obj.toString(),{span:12,count:13})
   assert(audit.ok)
   assert.deepEqual(audit.counts,{parts:19,vertices:156,faces:116,edges:234})
   for(const up of ['Z','Y']){
    if(!await p.isVisible('#obj'+up))await p.click('#exports summary')
    const triangles=(await capture(p,'#obj'+up)).toString()
    const check=inspect(triangles,{span:12,count:13,up})
    assert(check.ok)
    assert.deepEqual(check.counts,{parts:19,vertices:156,faces:236,edges:354})
    assert(!inspect(triangles,{span:12,count:13,up:up==='Y'?'Z':'Y'}).ok)
    assert.equal(await p.inputValue('#explode'),'45')
   }
   await p.locator('#diagnose').press('Enter')
   assert.equal(await p.getAttribute('#auditStatus','data-state'),'pass')
   for(const [id,metric] of [['axis','Axis'],['units','Units'],['winding','Winding'],['degenerate','Degenerate']]){
    await p.click('#'+id)
    assert.equal(await p.getAttribute('#audit'+metric,'data-state'),'fail')
    assert.equal(await p.getAttribute('#auditStatus','data-state'),'fail')
    assert(await p.locator('#audit').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'dialog horizontal overflow: '+id)
   }
   await p.keyboard.press('Escape')
   await p.waitForSelector('#audit',{state:'hidden'})
   assert.equal(await p.evaluate(()=>document.activeElement.id),'diagnose')
   if(!await p.isVisible('#obj'))await p.click('#exports summary')
   assert.deepEqual(await capture(p,'#obj'),obj,'The injected fault changed the download')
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
  case 'hack-window': {
   const times=p.locator('#moments button')
   assert.equal(await times.count(),9)
   for(const [i,total] of [3,3,3,2,1,0,1,1,0].entries()){
    await times.nth(i).press('Enter')
    assert.equal(await times.nth(i).getAttribute('aria-pressed'),'true')
    assert.equal(await p.innerText('#count'),String(total))
   }
   await times.first().press('Enter')
   assert.equal(await p.innerText('#count'),'3')
   await p.locator('#editions summary').press('Enter')
   for(const [i,expected] of [/2027-01-07 09:00/,/待核实/,/2027-01-09 09:00/].entries()){
    await p.locator('#edition-options button').nth(i).press('Enter')
    assert.match(await p.innerText('#edition-cards article:first-child'),i===1?/待核实/:/N81/)
    assert.match(await p.innerText('#edition-cards article:last-child'),expected)
    assert.equal(await p.innerText('#count'),'3')
   }
   break
  }
  case 'queue-clinic': {
   await p.locator('#commit-link').press('Enter')
   await p.locator('[data-fault="between"]').press('Enter')
   for(const [name,value] of [['early',0],['late',2],['atomic',1]]){
    await p.locator('input[name="'+name+'"][value="'+value+'"]').press('Space')
   }
   await p.locator('#reveal').press('Enter')
   await p.locator('#cut').press('Enter')
   const writes=()=>p.locator('.lane dl > div:first-child dd').allTextContents()
   assert.deepEqual(await writes(),['0 次','1 次 · W1','0 次'])
   await p.locator('#end').press('Enter')
   assert.deepEqual(await writes(),['0 次','2 次 · W1、W2','1 次 · W1'])
   assert(await p.isVisible('#conclusion'))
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
  case 'interview-replay': {
   const poison=new URL(await p.getAttribute('#poisonLink','href'),p.url()).href
   await p.goto(new URL(await p.getAttribute('#caseLink','href'),p.url()).href)
   await p.click('#demo')
   assert(await p.isVisible('#outcome'))
   assert(await p.isVisible('#evidence'))
   await p.goto(poison)
   assert(await p.isHidden('#inspect'))
   for(const [i,v] of ['2','9','no','pending'].entries())await p.selectOption('#pick'+i,v)
   await p.click('#lock')
   assert.equal(await p.locator('#answers .ok').count(),4)
   await p.locator('#answers button').nth(2).press('Enter')
   assert.match(await p.innerText('#event'),/9s · fail/)
   await p.keyboard.press('ArrowRight')
   assert.match(await p.innerText('#event'),/9s · dead/)
   break
  }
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
   const choices=p.locator('#practice-set a:visible')
   assert.equal(await choices.count(),10)
   assert.equal(await choices.first().getAttribute('href'),'hack-window/watch/index.html#trend')
   await choices.first().press('Enter')
   await p.waitForURL('**/hack-window/watch/index.html#trend')
   assert.equal(await p.locator('.series li').count(),6)
   await p.selectOption('#presence','重新出现')
   assert.equal(await p.locator('.series li').count(),1)
   await p.selectOption('#coverage','2')
   assert.equal(await p.locator('.series li').count(),2)
   assert.match(await p.innerText('.series li:first-child'),/海风花店/)
   assert.match(await p.innerText('.series li:first-child'),/最近两次 · 新见/)
   await p.locator('[data-scene="stars"]').press('Enter')
   assert.match(await p.innerText('#total'),/累计 Star/)
   assert.equal(await p.innerText('.chart li:first-child b'),'atelier/vase')
   await p.locator('[data-order="desc"]').press('Enter')
   assert.equal(await p.innerText('.chart li:first-child b'),'atelier/wave')
   assert.match(await p.innerText('.chart li:last-child'),/无对照/)
   await p.selectOption('#starDirection','moved')
   await p.selectOption('#starMin','6')
   assert.deepEqual(await p.locator('.chart b').allTextContents(),['atelier/wave','atelier/cedar'])
   await p.locator('[data-scene="watch"]').press('Enter')
   assert.equal(await p.innerText('#total'),'6 次命中，合计 5 条')
   await p.locator('#change').press('Space')
   assert.equal(await p.innerText('#total'),'5 次命中，合计 4 条')
   await p.locator('#clock button:last-child').press('Enter')
   assert.match(await p.innerText('#report'),/沿用缓存/)
   await p.locator('header a').press('Enter')
   await p.waitForSelector('#moments button')
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   assert.equal(await p.locator('a[href="watch/index.html"]').count(),1)
   assert.equal(await p.locator('a[href="watch/index.html#stars"]').count(),1)
   assert.equal(await p.locator('a[href="watch/index.html#trend"]').count(),1)
   await p.goBack()
   await p.waitForSelector('#total')
   await p.goBack()
   await p.waitForSelector('#catalog')
   const destinations=['receipt-lens/index.html#locations','deadline-lab/calendar.html','queue-clinic/race.html',
     'arch-studio/pairs.html','hack-window/eligibility.html','receipt-lens/recovery.html','deadline-lab/clock.html','interview-replay/remote.html',
     'trace-studio/examples/r010-weighted'+(width<=900?'-tall':'')+'.svg']
   for(const [i,dest] of destinations.entries()){
    assert.equal(await choices.nth(i+1).getAttribute('href'),dest)
    await choices.nth(i+1).press('Enter')
    await p.waitForURL(url=>(url.pathname+url.hash).endsWith('/'+dest))
    await p.waitForSelector(['#location-panel','#cases button','#order','#pair','#pick-solo','#reset','#choice1','#lang','#rr1'][i],{state:'attached'})
    if(i===0){
     await p.locator('[data-case=shared]').press('Enter')
     await p.waitForFunction(()=>document.getElementById('location-body').textContent.includes('不能唯一配对'))
     await p.locator('[data-case=decoys]').press('Enter')
     await p.waitForFunction(()=>document.getElementById('location-summary').textContent.includes('相差 1 字节'))
    }
    if(i===1){
     const options=p.locator('#cases button')
     await options.nth(1).press('Enter')
     assert(await p.isDisabled('#download'))
     await options.nth(2).press('Enter')
     const [d]=await Promise.all([p.waitForEvent('download'),p.locator('#download').press('Enter')])
     assert.equal(d.suggestedFilename(),'deadline-late-20270403T162500Z.ics')
     assert(readFileSync(await d.path(),'utf8').includes('DTSTART:20270403T162500Z'))
    }
    if(i===2){
     assert.equal(await p.locator('#order option').count(),20)
     assert(await p.isDisabled('#save'))
     await p.locator('#end').press('Enter')
     assert.equal(await p.locator('#events tr').count(),6)
     assert(await p.isEnabled('#save'))
    }
    if(i===3){
     for(let j=0;j<6;j++)await p.locator('#pair').press('Enter')
     assert.equal(parseFloat(await p.innerText('#opening')),1.174)
     await p.locator('#key').press('Enter')
     assert.equal(parseFloat(await p.innerText('#opening')),0)
    }
    if(i===4){
     await p.locator('#original').press('Enter')
     assert.equal(await p.innerText('#window'),'报名已截止')
     await p.locator('#updated').press('Enter')
     assert.equal(await p.innerText('#window'),'报名时限内')
     assert(await p.isDisabled('#review'))
    }
    if(i===8)assert.match((await p.textContent('#rr1')).replace(/\s/g,''),/^RR1[.].{111}$/)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await p.goBack()
    await p.waitForSelector('#catalog')
   }
   console.log(width,'OK: ten keyboard practice links, Star order reversal, sparse timelines and responsive poster')
   await predictions(p,width)
   if(process.argv.includes('--predictions-only')){
    assert.deepEqual(errors,[])
    await p.close()
    continue
   }
   await p.locator('video').evaluate(async v=>{
    v.muted=true
    await v.play()
    v.pause()
    if(Math.abs(v.duration-42)>.1)throw Error('Unexpected video duration')
    v.currentTime=17
   })
   await p.waitForFunction(()=>{const v=document.querySelector('video');return !v.seeking&&v.readyState>=2})
   assert.equal(await p.locator('video').evaluate(v=>Math.round(v.currentTime)),17)
   assert.equal(await p.getAttribute('video','src'),'showcase/v10/peony.mp4')
   assert.equal(await p.getAttribute('video','poster'),'showcase/v10/cover.png')
   const bridgeFilm=await p.locator('#bridgeFilm').evaluate(el=>el.href)
   await p.locator('#peony').press('Enter')
   await p.locator('#try').press('Enter')
   await p.locator('#low').press('Enter')
   const before=await p.innerText('#angles')
   await p.locator('#showPreview').press('Enter')
   await p.waitForSelector('#cancel:focus')
   await p.keyboard.press('Escape')
   assert.equal(await p.innerText('#angles'),before)
   await p.locator('#showPreview').press('Enter')
   // The card is decoded asynchronously. The preview moves focus when ready.
   await p.waitForSelector('#cancel:focus')
   await p.keyboard.press('Tab')
   assert.equal(await p.evaluate(()=>document.activeElement.id),'apply')
   await p.keyboard.press('Enter')
   await p.waitForSelector('#model:focus')
   const angles=await p.innerText('#angles')
   assert.match(angles,/0[.]065 弧度/)
   await p.keyboard.press('ArrowLeft')
   assert.notEqual(await p.innerText('#angles'),angles)
   assert.match(await p.innerText('#angles'),/0[.]065 弧度/)
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await p.goBack()
   await p.waitForSelector('#catalog')
   const bridge=await p.locator('#bridge').evaluate(el=>el.href)
   const routeFilm=await p.locator('#routeFilm').evaluate(el=>el.href)
   const old=await p.locator('#originalFilm').evaluate(el=>el.href)
   const comparison=await p.locator('#comparisonFilm').evaluate(el=>el.href)
   const routes=await p.locator('#routes').evaluate(el=>el.href)
   const parts=await p.locator('#parts').evaluate(el=>el.href)
   const standalone=await p.locator('#replay').evaluate(el=>el.href)
   const links=await p.locator('.row').evaluateAll(a=>a.map(el=>el.href).filter(l=>l.startsWith('file:')))
   assert.equal(links.length,8)
   for(let i=1;i<=5;i++){
    await p.locator('nav button').nth(i).click()
    assert.equal(await p.locator('.row').count(),2)
   }
   await p.goto(old)
   await p.waitForFunction(()=>Math.abs(document.querySelector('video')?.duration-28)<.1)
   await p.goto(comparison)
   await p.waitForFunction(()=>Math.abs(document.querySelector('video')?.duration-30)<.1)
   await p.emulateMedia({reducedMotion:'no-preference'})
   await p.goto(routeFilm)
   await p.waitForFunction(()=>Math.abs(document.querySelector('video')?.duration-38)<.1)
   await p.goto(bridgeFilm)
   await p.waitForFunction(()=>Math.abs(document.querySelector('video')?.duration-38)<.1)
   await p.goto(bridge)
   await p.locator('#study').press('Enter')
   await p.locator('#world').press('Enter')
   assert.deepEqual(await p.locator('article p').allTextContents(),[
    '全桥 224 个三角形 · 20 条开口边','全桥 224 个三角形 · 20 条开口边','全桥 236 个三角形 · 0 条开口边'])
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await p.goto(routes)
   assert.equal(await p.getAttribute('#scrub','max'),'911')
   await p.locator('#explore').press('Enter')
   assert.equal(await p.locator('#map option').count(),108)
   assert.equal(await p.inputValue('#map'),'R010')
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await p.locator('#motion').press('Enter')
   await p.locator('#first').press('Enter')
   await p.keyboard.press('ArrowRight')
   assert.equal(await p.inputValue('#scrub'),'1')
   await p.locator('#lesson').press('Enter')
   assert.equal(await p.getAttribute('#scrub','max'),'10')
   await p.goto(parts)
   await p.waitForSelector('tbody .beforeOnly')
   assert.equal(await p.locator('tbody .beforeOnly').count(),2)
   for(const [button,count] of [['complete-dir',0],['partial-dir',2]]){
    await p.locator('#'+button).press('Enter')
    await p.waitForFunction(n=>document.querySelector('#proof-result').innerText.includes('缺失 '+n+' 项'),count)
    const report=JSON.parse((await capture(p,'#export-proof')).toString())
    assert.equal(report.version,1)
    assert.equal(report.counts.missing,count)
    assert.equal(await p.locator('tbody .beforeOnly').count(),2)
   }
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   console.log(width,'OK: five films, peony restore, bridge geometry, weighted map player and two different directory checks')
   await p.goto(standalone)
   await p.locator('#scrub').press('End')
   assert.equal(await p.inputValue('#scrub'),'719')
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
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
   console.log(width,'OK: gallery, eight apps, receipt evidence, OBJ, editions, consumer crash, deadlines, interview and replay transfer')
   await p.close()
  }
 } finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
