// Optional offline playback test. Only --movie encodes and writes a new MP4.
'use strict'
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
const {file,digest,extract}=require('./build.cjs')
async function local(run){
  const tmp=fs.mkdtempSync(file('.run-'))
  process.env.TMPDIR=process.env.TEMP=process.env.TMP=tmp
  let browser
  try{
    browser=await require('playwright').chromium.launch({channel:'chrome',headless:true,
      env:{PATH:process.env.PATH,HOME:tmp,TMPDIR:tmp,TEMP:tmp,TMP:tmp},
      args:['--disable-background-networking','--disable-sync','--disable-component-update',
        '--disable-extensions','--no-default-browser-check','--no-first-run','--disable-breakpad','--disable-crash-reporter',
        '--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND']})
    const faults=[]
    async function visit(name,width=1280,height=880,motion='reduce'){
      const c=await browser.newContext({viewport:{width,height},locale:'zh-CN',offline:true,
        acceptDownloads:true,reducedMotion:motion,serviceWorkers:'block'})
      await c.route(/^https?:/,r=>{faults.push('network');return r.abort()})
      const p=await c.newPage()
      p.setDefaultTimeout(7000)
      p.on('pageerror',e=>faults.push(e.message.slice(0,80)))
      await p.goto(pathToFileURL(name).href)
      await p.evaluate(()=>document.fonts.ready)
      return p
    }
    await run({visit,tmp,chrome:browser.version()})
    require('node:assert/strict').deepEqual(faults,[])
  }finally{
    if(browser)await browser.close()
    fs.rmSync(tmp,{recursive:true,force:true})
  }
}
function failed(e){
  console.error(e.name,String(e.message).split('\n').filter(x=>!x.includes('--')).join(' ').slice(0,660).replace(/(file:)?\/\S+/g,'…'),e.stack?.match(/\w+\.cjs:\d+:\d+/)?.[0]||'')
  process.exitCode=1
}
const has=k=>process.argv.includes('--'+k)
const rebuild=has('movie')
const base=rebuild?'rebuilt':'.'
const report=extract(fs.readFileSync(file(base,'peony.html'),'utf8')).data
const score=require('./src/score.js')
const testFrames=[0,90,154,247,322,409,457,534,593,677,783,871,924,1007]
async function seek(p,n){
  await p.locator('#scrub').evaluate((b,n)=>{b.value=n;b.dispatchEvent(new Event('input'))},n)
  assert.equal(await p.textContent('#caption'),score.frame(n,report).part.line)
}
async function pixels(p,selector){
  return p.locator(selector).evaluate(async c=>{
    const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(v=>v.toString(16).padStart(2,'0')).join('')
  })
}
async function fit(p){
  const errors=await p.evaluate(()=>{
    const out=[]
    if(document.documentElement.scrollWidth>innerWidth)out.push('overflow')
    for(const b of document.querySelectorAll('button,a,input')){
      const r=b.getBoundingClientRect()
      if(!r.width)continue
      if(r.left<0||r.right>innerWidth||(!(b instanceof HTMLInputElement)&&(r.width<43.5||r.height<43.5)))out.push(b.id||b.textContent)
    }
    return out
  })
  assert.deepEqual(errors,[])
}
async function manual(p,width){
  await p.setViewportSize({width,height:width<600?740:920})
  await fit(p)
  await p.click('#try')
  for(const id of ['celadon','low']){
    const r=report.runs[id]
    await p.click('#'+id)
    await fit(p)
    const start=await pixels(p,'#model')
    const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#download')])
    assert.equal(digest(fs.readFileSync(await dl.path())),r.input.sha256)
    await p.click('#showPreview')
    await p.waitForSelector('#apply')
    await fit(p)
    assert.equal(await pixels(p,'#model'),r.preview.model.rgbaSHA256)
    assert.equal(await p.evaluate(()=>document.activeElement.id),'cancel')
    if(id==='low')await p.click('#cancel')
    else await p.keyboard.press('Escape')
    assert.equal(await pixels(p,'#model'),start)
    assert.match(await p.innerText('#status'),/已取消/)
    await p.keyboard.press('Enter')
    await p.waitForSelector('#apply')
    await p.keyboard.press('Tab')
    assert.equal(await p.evaluate(()=>document.activeElement.id),'apply')
    await p.keyboard.press('Enter')
    await fit(p)
    assert.equal(await p.evaluate(()=>document.activeElement.id),'model')
    const check=async pose=>{
      const text=await p.textContent('#angles')
      assert.ok(text.includes(score.deg(pose.yaw))&&text.includes(score.deg(pose.elevation)))
      const expected=await p.evaluate(async pose=>{
        const size=800,im=new ImageData(size,size)
        Porcelain.renderer(Porcelain.model(pose.bloom,pose.separation,pose.layers))(im,pose.yaw,pose.elevation,pose.rgb,size*pose.scale,pose.shift)
        return [...new Uint8Array(await crypto.subtle.digest('SHA-256',im.data))].map(v=>v.toString(16).padStart(2,'0')).join('')
      },pose)
      assert.equal(await pixels(p,'#model'),expected)
    }
    await check(r.input.view)
    for(let i=0;i<r.turns.length;i++)await p.keyboard.press('ArrowLeft')
    await check(r.turned.view)
    await p.click('#right')
    await check({...r.turned.view,yaw:r.turned.view.yaw-.14})
    await p.click('#left')
    await check(r.turned.view)
    await p.click('#reset')
    assert.equal(await pixels(p,'#model'),start)
  }
  await p.click('#watch')
}
async function movie(p){
  let b
  if(has('movie')){
    // Only the optional encoder requires WebCodecs.
    const encoder=p
    await encoder.addScriptTag({content:fs.readFileSync(file('src','mp4.js'),'utf8')})
    const bytes=await encoder.evaluate(async({frames,fps})=>{
      const c=document.getElementById('film'),s=document.getElementById('scrub')
      window.videoBytes=await PeonyMovie.encode(c,i=>{
        s.value=i;s.dispatchEvent(new Event('input'))
      },{frames,fps})
      return videoBytes.length
    },{frames:score.frames,fps:score.fps})
    const parts=[]
    for(let i=0;i<bytes;i+=262144){
      const part=await encoder.evaluate(i=>{
        let str=''
        for(let k=i;k<Math.min(i+262144,videoBytes.length);k+=8192)str+=String.fromCharCode(...videoBytes.subarray(k,k+8192))
        return btoa(str)
      },i)
      parts.push(Buffer.from(part,'base64'))
    }
    b=Buffer.concat(parts)

  }else b=fs.readFileSync(file('peony.mp4'))
  const video=await p.context().newPage()
  const dims=await video.evaluate(async text=>{
    const data=Uint8Array.from(atob(text),c=>c.charCodeAt(0))
    const v=document.createElement('video')
    window.v=v;v.src=URL.createObjectURL(new Blob([data],{type:'video/mp4'}))
    v.muted=true;document.body.append(v)
    await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error('decode'));setTimeout(()=>no(Error('timeout')),8000)})
    return [v.videoWidth,v.videoHeight,v.duration]
  },b.toString('base64'))
  assert.deepEqual(dims,[1280,720,score.seconds])
  const cmp=[]
  for(const n of testFrames){
    await seek(p,n)
    const expected=await p.evaluate(()=>{
      const c=document.createElement('canvas')
      c.width=640;c.height=360;c.getContext('2d').drawImage(document.querySelector('#film'),0,0,640,360)
      return c.toDataURL()
    })
    const err=await video.evaluate(async({expected,time})=>{
      await new Promise((ok,no)=>{v.onseeked=ok;v.currentTime=time;setTimeout(()=>no(Error('seek')),4500)})
      const img=new Image();img.src=expected;await img.decode()
      const layer=document.createElement('canvas')
      layer.width=640;layer.height=360
      const g=layer.getContext('2d',{willReadFrequently:true})
      function get(x){g.drawImage(x,0,0,640,360);return g.getImageData(0,0,640,360).data}
      const a=get(img),b=get(v)
      let sum=0
      for(let j=0;j<a.length;j+=4)for(let k=0;k<3;k++)sum+=Math.abs(a[j+k]-b[j+k])
      return +(sum/(640*360*3)).toFixed(3)
    },{expected,time:(n+.12)/score.fps})
    cmp.push([n,err])
  }
  assert.ok(cmp.every(a=>a[1]<5),JSON.stringify(cmp))
  if(rebuild)fs.writeFileSync(file(base,'peony.mp4'),b)
  console.log('H.264 decoded',JSON.stringify({dims,bytes:b.length,sha256:digest(b),rgbMAE640:cmp}))
}
local(async({visit,chrome})=>{
  if(!rebuild){
    const home=await visit(file('index.html'))
    for(const width of [320,390,768,960,1280]){
      await home.setViewportSize({width,height:800})
      await home.locator('details').evaluate(d=>d.open=true)
      await fit(home)
    }
    assert.equal(await home.locator('ol li').count(),score.parts.length)
    await home.waitForFunction(()=>document.querySelector('video').readyState>=1)
    assert.deepEqual(await home.locator('video').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration]),[1280,720,score.seconds])
    await home.click('.primary')
    await home.waitForSelector('body[data-ready=yes]')
    await home.context().close()
  }
  const p=await visit(file(base,'peony.html'),1280,930,'no-preference')
  await p.waitForSelector('body[data-ready=yes]')
  const frames=new Map()
  for(const n of testFrames){await seek(p,n);frames.set(n,await pixels(p,'#film'))}
  for(const n of testFrames.toReversed()){await seek(p,n);assert.equal(await pixels(p,'#film'),frames.get(n),'frame '+n)}
  await p.click('#restart')
  await p.waitForFunction(()=>+document.querySelector('#scrub').value>=6)
  await p.click('#play')
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.waitForSelector('#play:disabled')
  await p.click('#chapters button:nth-child(9)')
  assert.equal(await p.inputValue('#scrub'),'935')
  await p.click('#still')
  await seek(p,1003);await p.click('#play')
  await p.waitForFunction(()=>document.querySelector('#play').textContent==='重播')
  await p.click('#play')
  await p.waitForFunction(()=>+document.getElementById('scrub').value<100)
  await p.click('#play')
  for(const width of [320,390,640,768,1280])await manual(p,width)
  console.log(chrome,rebuild?'rebuilt player':'release entry','14 repeatable frames, keys, two cards × five widths, downloads and projections verified')
  await movie(p)
}).catch(failed)
