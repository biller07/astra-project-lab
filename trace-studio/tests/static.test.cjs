'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const {renderSVG}=require('../route-static.js')
const {parse}=require('../route.js')
const read=name=>fs.readFileSync(path.join(__dirname,'../examples',name),'utf8')
const r010=read('r010.json'), r011=read('r011.json')
const keys=['bfs','dijkstra','astar']
const field=(svg,id)=>svg.match(new RegExp('<text id="'+id+'"[^>]*>([^<]*)</text>'))?.[1]
const values=(svg,key)=>['steps','cost','count'].map(s=>field(svg,key+'-'+s))
function safe(svg) {
  assert.doesNotMatch(svg.replace('http://www.w3.org/2000/svg',''),/<[!?]|\b(?:href|style|src|on\w+)=|url\s*\(|(?:https?:|data:|javascript:)/i)
  assert.equal((svg.match(/http:/g)||[]).length,1)
  const tags=new Set([...svg.matchAll(/<\/?([\w:-]+)/g)].map(m=>m[1]))
  for(const tag of tags)assert.ok(['svg','title','desc','g','rect','path','polyline','text','tspan'].includes(tag),tag)
  const ids=[...svg.matchAll(/ id="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(ids).size,ids.length)
}
test('R010 uses only the selected prices, all final paths and expansion counts',()=>{
  const data=parse(r010)
  for(const mode of ['uniform','weighted'])for(const layout of ['wide','tall']){
    const svg=renderSVG(r010,mode,layout)
    safe(svg)
    assert.equal(renderSVG(r010,mode,layout),svg)
    assert.equal(svg.replaceAll(/<[^>]+>/g,'').includes(data.codes[mode]),true)
    assert.equal(svg.replaceAll(/<[^>]+>/g,'').includes(data.codes[mode==='uniform'?'weighted':'uniform']),false)
    assert.match(svg,/2026121309/)
    assert.equal((svg.match(/<polyline /g)||[]).length,3)
    const expected=mode==='weighted'?[[26,54,237],[28,36,217],[32,36,92]]:[[26,26,237],[26,26,237],[26,26,56]]
    for(const [i,key] of keys.entries()){
      const run=data.runs[mode][key]
      assert.deepEqual(values(svg,key),expected[i].map(String))
      assert.equal(field(svg,key+'-status'),'已到达')
      const xy=run.path.map(id=>(id%23*18+9)+','+(Math.floor(id/23)*18+9))
      assert.ok(svg.includes('id="'+key+'-route" points="'+xy.join(' ')+'"'))
    }
  }
})
test('R011 and a fully enclosed start have no path or price but do have expansions',()=>{
  for(const [text,count] of [[r011,'69'],[read('unreachable.json'),'1']]){
    for(const mode of ['uniform','weighted']){
      const svg=renderSVG(text,mode)
      safe(svg)
      assert.doesNotMatch(svg,/polyline|NaN|undefined|null/)
      for(const key of keys){
        assert.deepEqual(values(svg,key),['—','—',count])
        assert.equal(field(svg,key+'-status'),'不可达')
      }
    }
  }
})
test('static export refuses untrusted shapes, hidden-mode defects and repeated or oversized JSON',()=>{
  const good=renderSVG(r010,'weighted')
  for(const value of [null,{},parse(r010),r010.padEnd(65537),
    r010.replace('"schema":','"sch\\u0065ma":null,"schema":'),
    r010.replace('points','ms'),r010.replace('RR1.','RR1.a'),'<script/>']){
    assert.throws(()=>renderSVG(value,'weighted'))
  }
  for(const change of [
    x=>x.extra='<script>alert(1)</script>',
    x=>x.codes.uniform=JSON.parse(r011).codes.uniform,
    x=>x.runs.uniform.astar.cost++,
    x=>x.runs.uniform.bfs.visited.reverse(),
    x=>x.runs.weighted.dijkstra.path.pop(),
    x=>x.runs.weighted.bfs.path.push('"><image href="fake"/>')
  ]){
    const bad=JSON.parse(r010)
    change(bad)
    assert.throws(()=>renderSVG(JSON.stringify(bad),'weighted'))
  }
  for(const fake of [undefined,'__proto__','both','<script/>',new String('weighted')]){
    assert.throws(()=>renderSVG(r010,fake))
  }
  assert.throws(()=>renderSVG(r010,'weighted','tall" onload="x'))
  assert.equal(renderSVG(r010,'weighted'),good)
})

test('the two included static examples are reproducible download bytes',()=>{
  for(const id of ['r010','r011']){
    assert.equal(read(id+'-weighted.svg')===renderSVG(read(id+'.json'),'weighted','wide'),true,id)
  }
})
