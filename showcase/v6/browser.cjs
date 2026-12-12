// Optional browser smoke test and MP4 rebuild. The standalone HTML is sufficient to play.
'use strict'
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const film=require('./film.js')
const input=require('./evidence.json')
const sample=film.lesson(input)
const local=file=>path.join(__dirname,file)
const checkDir=local('.build')
const asset='routes.mp4'
const movie=process.argv.includes('--movie')
const checkMovie=process.argv.includes('--check-movie')
const cover=process.argv.includes('--cover')
async function access(browser){
  const problems=[]
  async function load(width,height,motion='no-preference',touch=false){
    const context=await browser.newContext({offline:true,viewport:{width,height},hasTouch:touch,reducedMotion:motion})
    const page=await context.newPage()
    page.setDefaultTimeout(4000)
    page.on('pageerror',e=>problems.push(e.name))
    page.on('request',r=>{if(/^https?:/.test(r.url()))problems.push('network')})
    await page.clock.install({time:new Date('2026-01-01T00:00:00Z')})
    await page.clock.pauseAt(new Date('2026-01-01T00:00:05Z'))
    await page.goto(pathToFileURL(local('routes.html')).href)
    await page.evaluate(()=>document.fonts.ready)
    return page
  }
  async function tabTo(p,target){
    for(let i=0;i<55;i++){
      if(await p.evaluate(s=>document.activeElement===document.querySelector(s),target))return
      await p.keyboard.press('Tab')
    }
    throw Error('Tab could not reach '+target)
  }
  const act=async(p,target)=>{await tabTo(p,target);await p.keyboard.press('Enter')}
  const extra=await require('./usability.cjs')({load,tabTo,act})
  const p=await load(390,720)
  await act(p,'#explore')
  await act(p,'#first')
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.getAttribute('#scrub','aria-valuetext'),'R010，第 1 轮，共 238 轮')
  await act(p,'#zoom button:last-child')
  await p.setViewportSize({width:900,height:720})
  await p.clock.runFor(100)
  await p.waitForFunction(()=>document.activeElement.id==='scrub',null,{polling:50})
  await act(p,'#lesson')
  await act(p,'#chapters button:nth-child(6)')
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.inputValue('#scrub'),'552')
  await act(p,'#play')
  await p.clock.runFor(1200)
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.clock.runFor(100)
  await p.waitForFunction(()=>document.querySelector('#motion').getAttribute('aria-pressed')==='true',null,{polling:50})
  const frame=await p.evaluate(()=>index)
  assert.ok(frame>552)
  await p.clock.runFor(1100)
  assert.equal(await p.evaluate(()=>index),frame)
  await p.context().close()
  assert.deepEqual(problems,[])
  console.log('Keyboard, resize focus, static mode and preference change OK',extra)
}
async function run(){
  fs.mkdirSync(checkDir,{recursive:true})
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',
    args:['--disable-background-networking','--disable-sync','--disable-component-update'],headless:true})
  try {
    await access(browser)
    const context=await browser.newContext({offline:true,reducedMotion:"no-preference",viewport:{width:1280,height:880}})
    const page=await context.newPage()
    page.setDefaultTimeout(5000)
    const faults=[]
    page.on('pageerror',e=>faults.push(e.name))
    page.on('request',r=>{if(/^https?:/.test(r.url()))faults.push('network')})
    await page.goto(pathToFileURL(local('routes.html')).href)
    await page.evaluate(()=>document.fonts.ready)
    const go=async n=>{
      await page.locator('#scrub').evaluate((e,value)=>{e.value=value;e.dispatchEvent(new Event('input'))},n)
      assert.equal(await page.innerText('#caption'),film.state(sample,n).caption)
    }
    const grab=async n=>{
      await go(n)
      const data=await page.locator('canvas').evaluate(c=>c.toDataURL('image/png').split(',')[1])
      return Buffer.from(data,'base64')
    }
    for(const n of [0,80,140,184,280,385,460,560,634,714,764,850,911]){
      const bytes=await grab(n)
      fs.writeFileSync(path.join(checkDir,n+'.png'),bytes)
      if(n===80&&cover)fs.writeFileSync(local('cover.png'),bytes)
    }
    await page.locator('nav button').nth(1).click()
    assert.equal(await page.inputValue('#scrub'),'96')
    await page.click('#play')
    await page.waitForFunction(()=>Number(document.getElementById('scrub').value)>100)
    await page.click('#play')
    const paused=await page.inputValue('#scrub')
    await page.waitForTimeout(130)
    assert.equal(await page.inputValue('#scrub'),paused)
    await go(907)
    await page.click('#play')
    await page.waitForFunction(()=>document.getElementById('play').textContent==='重播')
    await page.click('#play')
    await page.waitForFunction(()=>Number(document.getElementById('scrub').value)<25)
    await page.click('#play')
    await go(385)
    await page.click('#explore')
    assert.equal(await page.inputValue('#map'),'R010')
    assert.equal(await page.locator('#map option').count(),108)
    const seen=await page.evaluate(()=>{
      const select=document.getElementById('map')
      return [...select.options].map(option=>{
        select.value=option.value
        select.dispatchEvent(new Event('change'))
        return {id:option.value,code:document.getElementById('rr').textContent,
          cells:[...document.querySelectorAll('#metrics tr')].map(tr=>[...tr.cells].map(cell=>cell.textContent))}
      })
    })
    assert.deepEqual(seen,input.maps.map(m=>({id:m.id,code:m.code,cells:film.keys.map((k,i)=>{
      const r=m.runs[k]
      return [film.names[i],r.steps,r.sand,r.cost,r.expanded].map(v=>String(v??'—'))
    })})))
    await page.locator('#inventory button').filter({hasText:'R023'}).click()
    assert.equal(await page.inputValue('#map'),'R023')
    assert.equal(await page.locator('#map option').count(),3)
    await page.click('#first')
    await page.click('#next')
    assert.equal(await page.inputValue('#scrub'),'1')
    await page.click('#last')
    assert.equal(await page.inputValue('#scrub'),'180')
    await page.selectOption('#group','2')
    assert.equal(await page.locator('#map option').count(),12)
    assert.match(await page.innerText('#context'),/不可达/)
    await page.click('#lesson')
    assert.equal(await page.inputValue('#scrub'),'385')
    for (const n of [634,140,80,911,764,385,714,184,850,560,280,460,0]) {
      assert.deepEqual(await grab(n),fs.readFileSync(path.join(checkDir,n+'.png')))
    }
    await go(385)
    for(const width of [1280,768,390,320]){
      await page.setViewportSize({width,height:844})
      for (const mode of ['lesson','explore']) {
        await page.click('#'+mode)
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
        if(width<720) {
          await page.locator('#zoom button').last().click()
          assert.equal(await page.locator('#window.detail').count(),1)
          await page.locator('#zoom button').first().click()
        }
      }
      await page.click('#lesson')
    }
    assert.deepEqual(faults,[])
    console.log('Offline Chrome '+browser.version()+': 13 seeks identical, 108 map tables, controls and four widths OK')
    await page.setViewportSize({width:1280,height:880})
    if (movie || checkMovie) {
      let video,bytes
      if (movie) {
        await page.addScriptTag({content:fs.readFileSync(local('mp4.js'),'utf8')})
        bytes=await page.evaluate(async()=>{
          const encoded=await RouteMovie.encode(document.getElementById('film'),i=>show(i),{frames:912,fps:24})
          window.encoded=encoded
          return encoded.length
        })
        const pieces=[]
        for(let start=0;start<bytes;start+=262144){
          pieces.push(Buffer.from(await page.evaluate(offset=>{
            const data=window.encoded.subarray(offset,offset+262144)
            let text=''
            for(let i=0;i<data.length;i+=8192)text+=String.fromCharCode(...data.subarray(i,i+8192))
            return btoa(text)
          },start),'base64'))
        }
        video=Buffer.concat(pieces)
        assert.equal(video.length,bytes)
      } else {
        video=fs.readFileSync(local(asset))
        bytes=video.length
        await page.evaluate(base64=>{
          window.encoded=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
        },video.toString('base64'))
      }
      const result=await page.evaluate(async()=>{
        const v=document.createElement('video')
        v.src=URL.createObjectURL(new Blob([window.encoded],{type:'video/mp4'}))
        v.muted=true
        document.body.append(v)
        await new Promise((resolve,reject)=>{
          v.onloadeddata=resolve
          v.onerror=()=>reject(Error('MP4 decode failed'))
          setTimeout(()=>reject(Error('MP4 load timeout')),7000)
        })
        const ref=document.createElement('canvas')
        ref.width=v.videoWidth;ref.height=v.videoHeight
        const layer=ref.getContext('2d',{willReadFrequently:true})
        const errors=[]
        for (const n of [0,80,140,184,280,385,460,560,634,714,764,850,911]) {
          await new Promise((resolve,reject)=>{
            v.onseeked=resolve
            v.currentTime=(n+.15)/24
            setTimeout(()=>reject(Error('seek timeout')),4000)
          })
          layer.drawImage(v,0,0)
          show(n)
          const pixels=layer.getImageData(0,0,1280,720).data
          const target=ctx.getImageData(0,0,1280,720).data
          let diff=0
          for(let i=0;i<pixels.length;i+=4){
            for(let k=i;k<i+3;k++) diff+=Math.abs(pixels[k]-target[k])
          }
          errors.push(Math.round(diff*1000/(1280*720*3))/1000)
        }
        return [v.videoWidth,v.videoHeight,v.duration,errors]
      })
      assert.deepEqual(result.slice(0,3),[1280,720,38])
      assert.ok(Math.max(...result[3])<5)
      assert.deepEqual(faults,[])
      if(movie)fs.writeFileSync(local(asset),video)
      console.log('MP4 decoded: '+bytes+' bytes; geometry, seconds and 13 frame RGB mean absolute errors '+JSON.stringify(result))
    }
  } finally {await browser.close()}
}
run().catch(error=>{
  console.error(error.name, String(error.message).split('\n')[0].replace(/(file:)?\/\S+/g,'…').slice(0,220))
  process.exitCode=1
})
