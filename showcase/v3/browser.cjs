// Optional browser smoke test and MP4 rebuild. The standalone HTML is sufficient to play.
'use strict'
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const film=require('./film.js')
const sample=require('./inputs.json')
const local=file=>path.join(__dirname,file)
const checkDir=local('.build')
const asset='v3-replay.mp4'
const movie=process.argv.includes('--movie')
const cover=process.argv.includes('--cover')
async function run(){
  fs.mkdirSync(checkDir,{recursive:true})
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',
    args:['--disable-background-networking','--disable-sync','--disable-component-update'],headless:true})
  try {
    const context=await browser.newContext({offline:true,viewport:{width:1280,height:880}})
    const page=await context.newPage()
    page.setDefaultTimeout(5000)
    const faults=[]
    page.on('pageerror',e=>faults.push(e.name))
    page.on('request',r=>{if(/^https?:/.test(r.url()))faults.push('network')})
    await page.goto(pathToFileURL(local('v3-replay.html')).href)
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
    for(const n of [0,44,132,228,324,420,516,612,708]){
      const bytes=await grab(n)
      fs.writeFileSync(path.join(checkDir,n+'.png'),bytes)
      if(n===44&&cover)fs.writeFileSync(local('v3-cover.png'),bytes)
    }
    await page.locator('nav button').nth(1).click()
    assert.equal(await page.inputValue('#scrub'),'60')
    await page.click('#flip')
    assert.equal(await page.inputValue('#scrub'),'228')
    await page.click('#flip')
    assert.equal(await page.inputValue('#scrub'),'132')
    await page.click('#play')
    await page.waitForFunction(()=>Number(document.getElementById('scrub').value)>140)
    await page.click('#play')
    const paused=await page.inputValue('#scrub')
    await page.waitForTimeout(130)
    assert.equal(await page.inputValue('#scrub'),paused)
    await go(712)
    await page.click('#play')
    await page.waitForFunction(()=>document.getElementById('play').textContent==='重播')
    await page.click('#play')
    await page.waitForFunction(()=>Number(document.getElementById('scrub').value)<25)
    await page.click('#play')
    for (const n of [612,324,44,708,228,132,516,420,0]) {
      assert.deepEqual(await grab(n),fs.readFileSync(path.join(checkDir,n+'.png')))
    }
    for(const width of [1280,768,390,320]){
      await page.setViewportSize({width,height:844})
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    }
    assert.deepEqual(faults,[])
    console.log('Offline Chrome '+browser.version()+': 9 seeks matched pixel for pixel, playback and four widths OK')
    await page.setViewportSize({width:1280,height:880})
    if (movie) {
      await page.addScriptTag({content:fs.readFileSync(local('mp4.js'),'utf8')})
      const bytes=await page.evaluate(async()=>{
        const encoded=await V3Movie.encode(document.getElementById('film'),i=>show(i),{frames:720,fps:24})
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
      const video=Buffer.concat(pieces)
      assert.equal(video.length,bytes)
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
        for (const n of [0,44,132,228,324,420,516,612,708,719]) {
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
      assert.deepEqual(result.slice(0,3),[1280,720,30])
      assert.ok(Math.max(...result[3])<5)
      fs.writeFileSync(local(asset),video)
      console.log('MP4 decoded: '+bytes+' bytes; geometry, seconds and 10 frame RGB mean absolute errors '+JSON.stringify(result))
    }
  } finally {await browser.close()}
}
run().catch(error=>{
  console.error(error.name, String(error.message).split('\n')[0].replace(/(file:)?\/\S+/g,'…').slice(0,220))
  process.exitCode=1
})
