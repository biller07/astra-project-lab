// Exercise single-map views and motion controls against the frozen study.
'use strict'
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const input=require('./evidence.json')
const film=require('./film.js')
const lesson=film.lesson(input)
const canvas=async p=>createHash('sha256').update(await p.locator('#film').evaluate(c=>c.toDataURL())).digest('hex')
const widthList=[320,360,390,600,720,721,768,1280]

module.exports=async function verify({load,tabTo,act}){
  const page=await load(320,568,'reduce',true)
  const getPos=async()=>Number(await page.inputValue('#scrub'))
  const press=key=>page.keyboard.press(key)
  const seek=async n=>page.locator('#scrub').evaluate((el,value)=>{
    el.value=value
    el.dispatchEvent(new Event('input'))
  },n)
  const noOverflow=async tag=>{
    const widths=await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth])
    assert.ok(widths[1]<=widths[0],tag+' '+widths.join(' / '))
  }
  assert.equal(await page.getAttribute('#motion','aria-pressed'),'true')
  assert.equal(await page.getAttribute('#scrub','max'),'10')
  assert.equal(await page.locator('#next').isVisible(),false)
  await tabTo(page,'#play')
  const stills=[]
  for(let i=0;i<11;i++){
    assert.equal(await getPos(),i)
    assert.equal(await page.innerText('#caption'),lesson.cues[i][1])
    assert.match(await page.getAttribute('#scrub','aria-valuetext'),new RegExp('第 '+(i+1)+' 段，共 11 段'))
    const image=await canvas(page)
    await page.clock.runFor(1200)
    assert.equal(await canvas(page),image,'unrequested motion on card '+i)
    assert.equal(await page.evaluate(()=>index),[80,140,184,336,430,460,560,634,714,764,850][i],"underlying static frame "+i)
    stills.push(image)
    await noOverflow('静读 '+i)
    const button=await page.locator('#play').boundingBox()
    assert.ok(button.y>=0&&button.y+button.height<=569,'静读按钮离开视口 '+i)
    await press('Enter')
  }
  assert.equal(new Set(stills).size,11)
  assert.equal(await getPos(),0)
  await press('ArrowRight')
  assert.equal(await getPos(),1)
  await press('ArrowLeft')
  assert.equal(await getPos(),0)
  // Keyboard type-ahead works without invoking the native OS popup.
  await act(page,'#explore')
  await tabTo(page,'#group')
  await press('Tab')
  await page.keyboard.type('r023')
  assert.equal(await page.inputValue('#map'),'R023')
  assert.equal(await getPos(),180)
  await act(page,'#first')
  await tabTo(page,'#scrub')
  await press('ArrowRight')
  assert.equal(await getPos(),1)
  await press('End')
  assert.equal(await getPos(),Number(await page.getAttribute('#scrub','max')))
  await press('Home')
  assert.equal(await getPos(),0)
  await act(page,'#play')
  await page.clock.runFor(1400)
  assert.equal(await getPos(),1)
  await page.locator('#lesson').tap()
  assert.equal(await getPos(),0)
  // Each still must be an exact original canvas with the same subtitle.
  await page.locator('#motion').tap()
  assert.equal(await page.getAttribute('#scrub','max'),'911')
  const expected=[80,140,184,336,430,460,560,634,714,764,850]
  for(const [i,n] of expected.entries()){
    await seek(n)
    assert.equal(await page.evaluate(()=>index),n,'wrong frame at '+n)
    assert.equal(await canvas(page),stills[i],'pixel mismatch, same source frame '+n)
  }
  await seek(120)
  await page.locator('#play').tap()
  await page.clock.runFor(500)
  assert.ok(await getPos()>120)
  await page.locator('#motion').tap()
  const stopped=await canvas(page)
  await page.clock.runFor(1200)
  assert.equal(await canvas(page),stopped)
  await page.locator('#motion').tap()
  assert.equal(await canvas(page),stopped)
  await seek(120)
  await tabTo(page,'#scrub')
  await press('ArrowRight')
  assert.equal(await getPos(),121)
  await press('ArrowLeft')
  assert.equal(await getPos(),120)
  await seek(911)
  await page.locator('#play').tap()
  await page.clock.runFor(500)
  assert.ok(await getPos()>0&&await getPos()<24)
  await page.locator('#play').tap()

  for(const width of widthList){
    await page.setViewportSize({width,height:720})
    await page.clock.runFor(50)
    for(const n of [0,280,460,634,764,850]){
      await seek(n)
      await noOverflow('讲解 '+n)
      if(width<=720 && n>=280 && n<=764){
        assert.deepEqual(await page.locator('#numbers tbody tr').allTextContents(),await page.locator('#metrics tr').allTextContents())
      }
    }
    await page.locator('#explore').tap()
    await noOverflow('复验')
    if(width<=720){
      for(const b of await page.locator('#zoom button').all()){
        await b.tap()
        const box=await b.boundingBox()
        assert.ok(box.width>=44&&box.height>=44)
        await noOverflow('缩放')
      }
    }
    await page.locator('#lesson').tap()
    assert.equal(await getPos(),850)
  }
  await page.setViewportSize({width:320,height:568})
  await page.locator('#motion').tap()
  await page.locator('#explore').tap()
  const all=await page.evaluate(()=>{
    const el=document.getElementById('map')
    const names=['bfs','dijkstra','astar']
    const results=[]
    for(const option of el.options){
      el.value=option.value
      el.dispatchEvent(new Event('change'))
      const cells=[...document.querySelectorAll('#metrics tr')].map(r=>[...r.cells].map(c=>c.textContent))
      const totals=[]
      for(const [i,key] of names.entries()){
        const button=document.querySelectorAll('#zoom button')[i+1]
        button.click()
        const r=document.getElementById('film').getBoundingClientRect()
        const v=document.getElementById('window').getBoundingClientRect()
        const scale=r.width/1280
        // The top-left terrain cell, last cell and whole grid must line up.
        const delta=Math.max(Math.abs(r.left+(46+i*410)*scale-v.left),
          Math.abs(r.top+204*scale-v.top),Math.abs(368*scale-v.width),Math.abs(240*scale-v.height))
        if(delta>0.25)throw Error(option.value+' '+key+' grid alignment')
        totals.push([...document.querySelectorAll('#totals b')].map(b=>b.textContent))
      }
      results.push({id:el.value,code:document.getElementById('rr').textContent,cells,totals})
    }
    return results
  })
  const expectedMaps=input.maps.map(m=>{
    const totals=film.keys.map(k=>{
      const r=m.runs[k]
      return [r.steps,r.sand,r.cost,r.expanded].map(v=>String(v??'—'))
    })
    return {id:m.id,code:m.code,cells:totals.map((numbers,i)=>[film.names[i],...numbers]),totals}
  })
  assert.deepEqual(all,expectedMaps)
  await page.context().close()
  return {staticCues:11,widths:widthList,maps:all.length,gridViews:all.length*3}
}
