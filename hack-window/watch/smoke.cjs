'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright'),model=require('./model.js')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync','--disable-extensions']})
 try{
  const page=await b.newPage({offline:true,acceptDownloads:true,serviceWorkers:'block'})
  page.setDefaultTimeout(4000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push('network')})
  const press=s=>page.locator(s).press('Enter')
  const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  const save=async key=>{
   const [d]=await Promise.all([page.waitForEvent('download'),press('#save')])
   assert.equal(d.suggestedFilename(),key+'-synthetic.json')
   const result=JSON.parse(fs.readFileSync(await d.path(),'utf8'))
   assert.equal(result.kind,'合成')
   return result
  }
  await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href)
  for(const width of [1360,768,390,320]){
   await page.setViewportSize({width,height:970});await page.reload();await fit()
   assert.equal(await page.innerText('#total'),'6 次命中，合计 5 条')
   assert.deepEqual(await save('watch'),model.combine(1,[0,1,2],false))
   await press('#clock button:first-child')
   await page.locator('#change').press('Space')
   assert.equal(await page.locator('#report li').count(),0);await fit()
   assert.match(await page.innerText('#report'),/变化未知/)
   await press('#clock button:last-child')
   assert.match(await page.innerText('#report'),/11:00 刷新失败/)
   assert.equal(await page.innerText('#total'),'5 次命中，合计 4 条')
   assert.deepEqual(await save('watch'),model.combine(2,[0,1,2],true))
   await fit()
   if(process.env.WATCH_PROOF&&[1360,390].includes(width)){
    await page.evaluate(()=>document.activeElement.blur())
    await page.screenshot({path:path.join(process.env.WATCH_PROOF,'v12-lesson-'+width+'.png'),fullPage:true})
   }
   await page.emulateMedia({media:'print'})
   assert(await page.isHidden('nav'));assert(await page.isHidden('#watch'))
   assert.match(await page.innerText('body'),/合成练习/)
   assert.match(await page.innerText('body'),/刷新失败/)
   await page.emulateMedia({media:'screen'})
   for(let i=0;i<3;i++)await page.locator('#rules input').nth(i).press('Space')
   assert(await page.isDisabled('#save'));assert(await page.isDisabled('#print'))
   for(const key of ['douyin','zhihu']){
    await press('button[data-scene="'+key+'"]');await fit()
    assert.equal(await page.locator('#report li').count(),5)
    await page.selectOption('#movement','上升')
    const rank=await save(key)
    assert.equal(rank.rows.length,1)
    assert.deepEqual(rank.rows[0],model.ranking(key).rows[0])
    await page.selectOption('#movement','本次未见');await fit()
    assert.equal(await page.locator('#report li').count(),1)
   }
   await press('button[data-scene="watch"]')
   assert(await page.isDisabled('#save'))
   await page.locator('#rules input').nth(3).press('Space')
   assert(await page.isEnabled('#save'));await fit()
   console.log('PASS',width,'three samples, cached source, new vs missing, two rankings, four exports, print layout')
  }
  assert.deepEqual(errors,[])
  console.log('PASS synthetic data offline, no remote requests or page errors')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
