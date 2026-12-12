// Optional browser smoke test and MP4 rebuild. The standalone HTML is sufficient to play.
'use strict'
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const film=require('./film.js')
const local=file=>path.join(__dirname,file)
const checkDir=local('.build')
const asset='bridge.mp4'
const movie=process.argv.includes('--movie')
const checkMovie=process.argv.includes('--check-movie')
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
    page.on('pageerror',e=>faults.push(e.message.slice(0,100)))
    page.on('request',r=>{if(/^https?:/.test(r.url()))faults.push('network')})
    await page.goto(pathToFileURL(local('bridge.html')).href)
    await page.evaluate(()=>document.fonts.ready)
    assert.deepEqual(faults,[])
    const grab=async n=>{
      await page.locator('#scrub').evaluate((el,k)=>{el.value=k;el.dispatchEvent(new Event('input'))},n)
      assert.equal(await page.innerText('#caption'),film.state(n).caption)
      return Buffer.from(await page.locator('#film').evaluate(c=>c.toDataURL().split(',')[1]),'base64')
    }
    const frames=[0,70,150,213,271,328,431,480,538,626,710,793,887,911]
    const saved=new Map()
    for(const n of frames){
      const image=await grab(n)
      saved.set(n,image)
      if(cover&&n===70)fs.writeFileSync(local('cover.png'),image)
      if(process.argv.includes('--screens'))fs.writeFileSync(path.join(checkDir,n+'.png'),image)
    }
    for(const n of frames.toReversed())assert.ok((await grab(n)).equals(saved.get(n)),'inconsistent frame '+n)
    await page.click('#play')
    await page.waitForFunction(()=>Number(document.getElementById('scrub').value)>3)
    await page.click('#play')
    await page.click('#quiet')
    await page.click('#play')
    const locked=await page.inputValue('#scrub')
    await page.waitForTimeout(180)
    assert.equal(await page.inputValue('#scrub'),locked)
    for(const [i,n] of film.stills.entries()){
      await page.locator('#scrub').evaluate((el,k)=>{el.value=k;el.dispatchEvent(new Event('input'))},i)
      assert.equal(await page.innerText('#caption'),film.state(n).caption)
      const actual=await page.locator('#film').evaluate(c=>c.toDataURL())
      await page.click('#quiet')
      assert.ok((await grab(n)).equals(Buffer.from(actual.split(',')[1],'base64')))
      await page.click('#quiet')
    }
    await page.click('#quiet')
    await page.click('#study')
    const read=()=>page.locator('article p').allTextContents()
    const expected=['单座 10 个三角形 · 10 条开口边','单座 10 个三角形 · 10 条开口边','单座 16 个三角形 · 0 条开口边']
    for(const id of ['left','right','world']){
      await page.click('#'+id)
      for(const angle of ['front','rear','reset']){
        await page.click('#'+angle)
        if(id!=='world'){
          assert.deepEqual(await read(),expected)
          const pixels=await page.locator('article canvas').evaluateAll(canvases=>{
            const images=canvases.map(c=>c.toDataURL())
            const center=canvases.map(c=>[...c.getContext('2d').getImageData(300,202,1,1).data])
            return {same:images[0]===images[1],different:images[1]!==images[2],center}
          })
          assert.ok(pixels.same&&pixels.different,'aligned views must separate missing and present caps')
          if(angle!=='reset'){
            assert.deepEqual(pixels.center[0],[16,40,59,255],'line of sight passes through both open ends')
            assert.notDeepEqual(pixels.center[2],pixels.center[0],'the repaired cap must intercept the same ray')
          }
        }else assert.deepEqual(await read(),['全桥 224 个三角形 · 20 条开口边','全桥 224 个三角形 · 20 条开口边','全桥 236 个三角形 · 0 条开口边'])
      }
    }
    await page.click('#left')
    await page.click('#marks')
    assert.equal(await page.getAttribute('#marks','aria-pressed'),'false')
    await page.click('#marks')
    if(process.argv.includes('--screens'))await page.screenshot({path:path.join(checkDir,'lab.png')})
    await page.locator('#angle').focus()
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.inputValue('#angle'),'-24')
    for(const width of [320,390,720,930,1280]){
      await page.setViewportSize({width,height:880})
      for(const id of ['study','watch']){
        await page.click('#'+id)
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),id+' '+width)
      }
    }
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.waitForFunction(()=>document.getElementById('quiet').getAttribute('aria-pressed')==='true')
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.waitForFunction(()=>document.getElementById('quiet').getAttribute('aria-pressed')==='false')
    assert.deepEqual(faults,[])
    console.log('Offline Chrome '+browser.version()+': 14 seeks identical; playback, static mode, 9 views, keys and 5 widths OK')
    if (movie || checkMovie) {
      let video,bytes
      if (movie) {
        await page.addScriptTag({content:fs.readFileSync(local('mp4.js'),'utf8')})
        bytes=await page.evaluate(async()=>{
          const encoded=await BridgeMovie.encode(document.getElementById('film'),i=>show(i),{frames:912,fps:24})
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
        for (const n of [0,70,150,213,271,328,431,480,538,626,710,793,887,911]) {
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
      console.log('MP4 decoded: '+bytes+' bytes; geometry, seconds and 14 frame RGB mean absolute errors '+JSON.stringify(result))
    }
  } finally {await browser.close()}
}
run().catch(error=>{
  console.error(error.name, String(error.message).split('\n').slice(0,7).join(' ').replace(/(file:)?\/\S+/g,'…').slice(0,220))
  process.exitCode=1
})
