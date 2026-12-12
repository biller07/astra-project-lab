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
