'use strict'
const assert=require('node:assert/strict'),test=require('node:test'),M=require('./model.js')
const preset=[0,1,2]
test('first sample has no comparison or implied new arrivals',()=>{
 const d=M.combine(0,preset,false)
 assert.deepEqual([d.unique,d.hits,d.absent.length],[5,5,0])
 assert(d.groups.every(g=>g.changes===null))
 assert(d.rows.every(r=>r.status==='baseline'))
 assert.equal(M.combine(0,preset,true).unique,0)
})
test('overlap explains each reason, earlier sample is separate',()=>{
 const d=M.combine(1,preset,false)
 assert.deepEqual([d.unique,d.hits,d.absent.length],[5,6,1])
 assert.equal(d.rows[0].reasons.length,2)
 assert.equal(d.rows[1].priorTitle,'成都城市记忆巡展')
 assert(d.absent[0].label.startsWith('郑州'))
 assert(!d.rows.some(x=>x.url===d.absent[0].url))
 assert.deepEqual(d.rows.filter(x=>x.source==='repos').map(r=>[r.priorStars,r.stars,r.starDelta]),[[45,48,3],[90,88,-2]])
})
test('latest changes are preserved through one failed source refresh',()=>{
 const a=M.combine(1,preset,true),b=M.combine(2,preset,true)
 assert.equal(a.unique,4);assert.equal(a.hits,5)
 assert.deepEqual(b.rows,a.rows)
 assert.deepEqual(b.groups.map(x=>x.asof),a.groups.map(x=>x.asof))
 assert.deepEqual(b.groups.map(x=>x.state),['cached','compared'])
 assert.equal(M.combine(2,[],true).unique,0)
})
test('all choices, modes and times retain synthetic provenance',()=>{
 for(let mask=0;mask<32;mask++)for(const t of [0,1,2])for(const ch of [true,false]){
  const d=M.combine(t,M.choices.flatMap((_,i)=>mask&(1<<i)?[i]:[]),ch)
  assert.equal(d.kind,'合成')
  assert.equal(d.hits,d.rows.reduce((n,x)=>n+x.reasons.length,0))
  assert.equal(new Set(d.rows.map(x=>x.url)).size,d.unique)
  assert([...d.rows,...d.absent].every(r=>r.url.startsWith('https://example.invalid/')))
  assert(!d.rows.some(x=>ch&&x.status==='same'&&!x.starDelta))
 }
})
test('two independent synthetic rankings, no fabricated search values',()=>{
 for(const [key,delta] of [['douyin',1],['zhihu',2]]){
  const d=M.ranking(key)
  assert.equal(d.kind,'合成');assert.equal(d.rows.length,5)
  assert.deepEqual(d.rows.filter(r=>r.delta>0).map(r=>r.delta),[delta])
  assert.equal(d.rows.filter(r=>!r.after).length,1)
  assert.equal(d.rows.filter(r=>!r.before).length,1)
  if(key==='zhihu')assert(d.rows.every(r=>r.heatBefore===null&&r.heatAfter===null))
 }
 assert.throws(()=>M.ranking('bad'))
})
test('cumulative order and signed movement answer different questions',()=>{
 const totals=M.stars(),rise=M.stars(1,'desc'),fall=M.stars(1,'asc')
 assert.deepEqual(totals.rows.map(r=>r.stars),[88,72,63,48,29,21,17])
 assert.deepEqual(rise.rows.map(r=>r.delta),[9,3,3,0,-2,-6,null])
 assert.deepEqual(fall.rows.map(r=>r.delta),[-6,-2,0,3,3,9,null])
 for(const doc of [rise,fall]){
  assert.deepEqual(doc.rows.filter(r=>r.delta===3).map(r=>r.stars),[63,48])
  assert.equal(doc.rows.at(-1).priorStars,null)
  assert.equal(doc.rows.at(-1).stars,72)
 }
 assert.deepEqual(totals.summary,{intervalSeconds:3600,cached:false,up:3,down:2,zero:1,unpaired:1})
 assert.deepEqual(M.stars(),totals)
})
test('cutoffs include ties, missing is unpaired, cache retains original time',()=>{
 const a=M.stars(1,'desc','moved',6),b=M.stars(2,'desc','moved',6)
 assert.deepEqual(a.rows.map(r=>r.delta),[9,-6])
 assert.deepEqual(b.rows,a.rows)
 assert.equal(b.asof,a.asof);assert.notEqual(b.attempted,b.asof);assert(b.summary.cached)
 assert.equal(M.stars(1,'source','up',10).rows.length,0)
 assert.deepEqual(M.stars(1,'desc','zero').rows.map(r=>r.delta),[0])
 assert.deepEqual(M.stars(1,'asc','unpaired').rows.map(r=>r.delta),[null])
 assert.equal(M.stars(0,'asc','unpaired').rows.length,6)
 assert.equal(M.stars(0,'desc','up',1).rows.length,0)
 assert.throws(()=>M.stars(1,'desc','up',-1))
 assert.throws(()=>M.stars(1,'invalid'))
 assert.throws(()=>M.stars(1,'desc','other'))
})
test('all synthetic controls agree with direct before and after arithmetic',()=>{
 for(const phase of [0,1,2])for(const order of ['source','desc','asc'])
 for(const dir of ['all','up','down','moved','zero','unpaired'])for(const n of [1,3,4,6,9,10]){
  const d=M.stars(phase,order,dir,n)
  assert.equal(d.kind,'合成')
  const raw=M.stars(phase)
  const qualified=raw.rows.filter(r=>{
   if(dir==='all')return true
   if(r.priorStars===null)return dir==='unpaired'
   const value=r.stars-r.priorStars
   return {up:value>=n,down:value<=-n,moved:Math.abs(value)>=n,zero:value===0,unpaired:false}[dir]
  })
  assert.deepEqual(d.rows.map(r=>r.label).sort(),qualified.map(r=>r.label).sort())
  assert(d.rows.every(r=>r.url.startsWith('https://example.invalid/')&&r.delta===(r.priorStars===null?null:r.stars-r.priorStars)))
 }
})
for(const key of ['douyin','zhihu']){
 test(key+' four snapshots distinguish unseen from unseen in the last pair',()=>{
  const full=M.trend(key),short=M.trend(key,2)
  assert.equal(full.kind,'合成');assert.equal(full.format,'hack-window-trend/1')
  assert.deepEqual(full.samples.map(x=>x.size),[4,4,3,5])
  assert.deepEqual(short.samples.map(x=>x.size),[4,4,2,5])
  assert.equal(full.titleCount,6)
  assert.deepEqual(full.rows.map(r=>r.latest),[1,2,3,4,5,null])
  assert.deepEqual(full.rows.map(r=>r.pairStatus),['上升','新见','下降','新见','下降',null])
  assert.deepEqual(full.rows.map(r=>r.status),['连续出现','重新出现','连续出现','首次见到','连续出现','本次未见'])
  assert.deepEqual(full.rows[0].history.map(r=>r.rank),[2,1,3,1].map((n,i)=>key==='zhihu'&&i===0?3:n))
  assert.equal(full.rows[0].delta,2);assert.equal(short.rows[0].delta,null)
  assert.equal(short.rows[0].status,'重新出现');assert.equal(short.rows[0].pairStatus,'新见')
  assert.equal(short.rows[0].history[2],null)
  assert.deepEqual(full.rows.slice(1),short.rows.slice(1))
  for(const r of M.ranking(key).rows){
   const history=full.rows.find(x=>x.title===r.title).history
   assert.deepEqual(history.slice(0,2).map(x=>x?.rank??null),[r.before,r.after])
  }
  for(const limit of [2,3])for(const status of ['连续出现','重新出现','首次见到','本次未见']){
   const filtered=M.trend(key,limit,status)
   assert.deepEqual(filtered.rows,(limit===2?short:full).rows.filter(r=>r.status===status))
   assert.equal(filtered.titleCount,6)
   assert.equal(filtered.filter.status,status)
  }
  assert.throws(()=>M.trend(key,1),/样本范围/)
  assert.throws(()=>M.trend(key,2,'新见'),/出现状态/)
 })
}
