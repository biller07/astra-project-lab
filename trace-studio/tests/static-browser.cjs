// Optional offline test. It reads the actual saved files, not just the preview.
'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const root=path.resolve(__dirname,'..')
const keep=process.env.EVIDENCE
const dir=keep||fs.mkdtempSync(path.join(os.tmpdir(),'trace-posters-'))
const input=id=>path.join(root,'examples',id+'.json')
const source=id=>fs.readFileSync(input(id),'utf8')
const fileURL=f=>pathToFileURL(f).href
const keys=['bfs','dijkstra','astar']

// Parse in an inert document first. The tag and attribute set is closed.
function validateXML(bytes){
  const doc=new DOMParser().parseFromString(bytes,'image/svg+xml')
  const allowed=new Set(['svg','title','desc','g','rect','path','polyline','text','tspan'])
  const attrs=new Set(['xmlns','viewBox','font-family','xml:lang','width','height','x','y',
    'id','transform','rx','fill','stroke','stroke-width','stroke-linejoin','font-size',
    'font-weight','text-anchor','d','points'])
  if(doc.doctype||doc.documentElement.tagName!=='svg'||doc.childNodes.length!==1)throw Error('SVG root')
  for(const e of doc.querySelectorAll('*')){
    if(e.namespaceURI!=='http://www.w3.org/2000/svg'||!allowed.has(e.tagName))throw Error('element '+e.tagName)
    for(const a of e.attributes){
      if(!attrs.has(a.name)||a.name!=='xmlns'&&/url\s*\(|:|\\|[<>]/i.test(a.value))throw Error('attribute '+a.name)
    }
  }
  return doc.querySelectorAll('polyline').length
}

async function checkFile(page,file,text,mode,layout){
  const bytes=fs.readFileSync(file,'utf8')
  const data=JSON.parse(text)
  const runs=data.runs[mode]
  assert.equal(await page.evaluate(validateXML,bytes),runs.bfs.path.length?3:0)
  await page.setViewportSize(layout==='wide'?{width:1280,height:800}:{width:320,height:568})
  await page.goto(fileURL(file))
  const info=await page.evaluate(async()=>{
    await document.fonts.ready
    const svg=document.documentElement
    const rect=svg.getBoundingClientRect()
    const text=[...document.querySelectorAll('text')]
    const boxes=text.map(t=>t.getBoundingClientRect())
    const errors=[]
    boxes.forEach((b,i)=>{
      if(!b.height||!b.width||b.left<-.1||b.right>rect.right+.1||b.top<-.1||b.bottom>rect.bottom+.1)
        errors.push('outside: '+text[i].textContent)
      for(let j=0;j<i;j++){
        const a=boxes[j]
        if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5)
          errors.push('collision: '+text[i].textContent+' / '+text[j].textContent)
      }
    })
    const get=id=>document.getElementById(id)
    const copy=document.createRange()
    copy.selectNodeContents(get('rr1'))
    getSelection().removeAllRanges()
    getSelection().addRange(copy)
    const rr1=getSelection().toString()
    getSelection().removeAllRanges()
    const records=['bfs','dijkstra','astar'].map(key=>{
      const item=field=>get(key+'-'+field)
      const positions=field=>[...(item(field)?.getAttribute('d')||'').matchAll(/M(\d+) (\d+)/g)].map(m=>[+m[1],+m[2]])
      return {
        numbers:['steps','cost','count','status'].map(k=>item(k).textContent),
        points:item('route')?.getAttribute('points')||'',
        expanded:positions('expanded'),walls:positions('walls'),sand:positions('sand'),
        endpoints:['S','G'].map(id=>[+item(id).getAttribute('x'),+item(id).getAttribute('y')]),
        size:item('cost').getBoundingClientRect().height,
        offset:item('grid').getScreenCTM().e,top:item('grid').getScreenCTM().f
      }
    })
    return {records,rr1,code:get('rr1').textContent,errors,width:svg.scrollWidth,
      price:get('price').textContent,seed:get('seed').textContent}
  })
  assert.deepEqual(info.errors,[])
  assert.equal(info.rr1,data.codes[mode])
  assert.equal(info.code,data.codes[mode])
  assert.ok(info.price.includes('沙地 '+(mode==='uniform'?1:5)+' 点'))
  assert.ok(info.width<=(layout==='wide'?1280:320))
  // Inspect every saved coordinate against the original replay arrays.
  const {grid,seed}=require('../route.js').parse(text)
  assert.ok(info.seed.includes(String(seed)))
  const xy=id=>[id%23*18+9,Math.floor(id/23)*18+9]
  const tile=id=>xy(id).map(v=>v-8)
  const ids=v=>grid.cells.flatMap((c,id)=>c===v?[id]:[])
  for(const [i,r] of info.records.entries()){
    const run=runs[keys[i]],found=run.path.length>0
    const expanded=run.visited.slice(0,run.visited.length-Number(found))
    assert.deepEqual(r.numbers,[found?String(run.path.length-1):'—',String(run.cost??'—'),String(expanded.length),found?'已到达':'不可达'])
    assert.equal(r.points,run.path.map(id=>xy(id).join(',')).join(' '))
    assert.deepEqual(r.expanded,expanded.map(tile))
    assert.deepEqual(r.walls,ids(0).map(tile))
    assert.deepEqual(r.sand,ids(5).map(id=>[xy(id)[0],xy(id)[1]-5]))
    assert.deepEqual(r.endpoints,[grid.start,grid.goal].map(id=>[xy(id)[0],xy(id)[1]+5]))
    assert.ok(r.size>=20,'metric shrunk below 20 CSS pixels')
    if(i){
      const prev=info.records[i-1]
      if(layout==='wide')assert.ok(r.offset>prev.offset&&r.top===prev.top)
      else assert.ok(r.top>prev.top&&r.offset===prev.offset)
    }
  }
  return bytes
}

async function main(){
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,
    args:['--disable-background-networking','--disable-sync','--disable-component-update']})
  try{
    const context=await browser.newContext({offline:true,viewport:{width:1280,height:800}})
    const errors=[]
    context.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('network')})
    context.on('weberror',e=>errors.push(e.error().name))
    const page=await context.newPage(),view=await context.newPage()
    page.setDefaultTimeout(4500)
    const click=selector=>page.click(selector)
    const download=async(selector,name,saveAs)=>{
      const [dl]=await Promise.all([page.waitForEvent('download'),click(selector)])
      assert.equal(dl.suggestedFilename(),name)
      const out=path.join(dir,saveAs)
      await dl.saveAs(out)
      assert.equal(await dl.failure(),null)
      return out
    }
    const load=async id=>{
      await click('#import')
      await page.setInputFiles('#file',input(id))
      await page.waitForFunction(s=>document.getElementById('json').value===s,source(id))
      await click('#apply')
      assert.equal(await page.isVisible('#editor'),false)
    }
    await page.goto(fileURL(path.join(root,'index.html')))
    assert.equal(await page.isVisible('#exportStatic'),false)
    for(const id of ['r010','r011']){
      await load(id)
      assert.equal(await page.isVisible('#posterImage'),false)
      const dynamic=await download('#export','route-dijkstra.svg',id+'-animated.svg')
      assert.match(fs.readFileSync(dynamic,'utf8'),/<animate /)
      await click('[data-alg="astar"]')
      await click('#rStart')
      await click('#posterPreview')
      for(const mode of ['weighted','uniform'])for(const layout of ['wide','tall']){
        await page.selectOption('#posterMode',mode)
        await page.selectOption('#posterLayout',layout)
        const preview=await page.locator('#posterImage').evaluate(async img=>{await img.decode();return img.src})
        if(keep&&id==='r011'&&layout==='wide'&&mode==='weighted'){
          await page.waitForSelector('#notice',{state:'hidden'})
          await page.locator('#posterImage').screenshot({path:path.join(dir,'unreachable.png')})
        }
        const file=await download('#exportStatic','route-'+mode+'-'+layout+'.svg',id+'-'+mode+'-'+layout+'.svg')
        const bytes=await checkFile(view,file,source(id),mode,layout)
        assert.equal(decodeURIComponent(preview.split(',')[1]),bytes)
        assert.equal(await page.inputValue('#rRound'),'0')
        assert.equal(await page.getAttribute('[data-alg="astar"]','aria-pressed'),'true')
      }
      if(id==='r010'){
        const good=source(id)
        const other=JSON.parse(good)
        other.runs.weighted.dijkstra.cost++
        const before=await page.getAttribute('#posterImage','src')
        await click('#import')
        for(const bad of ['{',good.replace('"points"','"ms"'),JSON.stringify(other),
          good.replace('"schema":','"schema":null,"schema":'),good.replace('RR1.','RR1.!')]){
          await page.fill('#json',bad)
          await click('#apply')
          assert.ok(await page.isVisible('#editor'))
          assert.ok((await page.innerText('#error')).length)
          assert.equal(before===await page.getAttribute('#posterImage','src'),true)
        }
        await page.keyboard.press('Escape')
        await page.evaluate(()=>{window.savedURL=URL.createObjectURL;URL.createObjectURL=()=>{throw Error('simulated')}})
        await click('#exportStatic')
        assert.ok(await page.isVisible('#posterError'))
        assert.equal(await page.isVisible('#notice'),false)
        await page.evaluate(()=>{URL.createObjectURL=window.savedURL;delete window.savedURL})
        const restored=await download('#exportStatic','route-uniform-tall.svg','restored.svg')
        assert.equal(await page.isVisible('#posterError'),false)
        assert.ok(fs.readFileSync(restored).equals(fs.readFileSync(path.join(dir,'r010-uniform-tall.svg'))))
      }
    }
    await click('#restore')
    assert.equal(await page.isVisible('#exportStatic'),false)
    await page.setViewportSize({width:320,height:568})
    await page.reload()
    await load('r010')
    assert.equal(await page.inputValue('#posterLayout'),'tall')
    await click('#posterPreview')
    for(const width of [320,390,730,768,1024,1440]){
      await page.setViewportSize({width,height:850})
      const value=width<=730?'tall':'wide'
      await page.waitForFunction(v=>document.getElementById('posterLayout').value===v,value)
      await page.locator('#posterImage').evaluate(img=>img.decode())
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      const box=await page.locator('#exportStatic').boundingBox()
      assert.ok(box.width>=44&&box.height>=44)
      if(keep&&[320,1440].includes(width))
        await page.locator('.poster').screenshot({path:path.join(dir,'poster-'+width+'.png')})
    }
    assert.deepEqual(errors,[])
    console.log('Trace Studio · Chrome '+browser.version()+' · 8 static downloads, 2 animations, 6 recovery cases, 6 widths OK')
  }finally{
    await browser.close()
    if(!keep)fs.rmSync(dir,{recursive:true,force:true})
  }
}
main().catch(e=>{
  console.error(e.name,e.stack.split('\n').filter(s=>s.includes('static-browser.cjs')).map(s=>s.split('/').at(-1)).join(' '),
    String(e.message).split('\n').slice(0,8).join(' ').replace(/\/\S+/g,'…').slice(0,380))
  process.exitCode=1
})
