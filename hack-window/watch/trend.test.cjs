const test=require('node:test'),assert=require('node:assert/strict')
const T=require('./trend-core.js'),R=require('./rank-core.js')
for(const key of ['douyin','zhihu']){
 const texts=T.demo(key),rows=T.build(texts,key)
 test(key+' sort by time then preserve readings and missingness',()=>{
  const r=T.build(texts.slice().reverse(),key)
  assert.deepEqual(r,rows)
  assert.equal(r.sourceEntry,R.sources[key].url)
  assert.deepEqual(r.samples.map(s=>s.size),[4,4,3,5])
  assert.equal(r.samples[2].asof,'2026-01-01T11:30:00+08:00')
  const cat=r.rows.find(x=>x.title==='山顶的猫')
  assert.deepEqual(cat,{title:'山顶的猫',history:[{rank:4,heat:null},null,null,{rank:2,heat:null}],seen:2,streak:1,best:2,latest:2,delta:null,status:'重新出现'})
  assert.equal(r.rows.find(x=>x.title==='雨后的樱树').history[3].heat,'10.2万')
 })
 test(key+' labels, filters and null last, two-snapshot parity',()=>{
  const a=T.select(rows,{order:'delta'})
  assert.deepEqual(a.map(r=>r.delta),[2,-1,-4,null,null,null])
  assert.deepEqual(T.select(rows,{order:'streak'}).map(r=>r.streak),[4,4,3,1,1,0])
  assert.deepEqual(T.select(rows,{order:'seen'}).map(r=>r.seen),[4,4,3,2,2,1])
  assert.deepEqual(T.select(rows,{status:'连续出现',keyword:' 海风 '}).map(r=>r.delta),[2])
  assert.deepEqual(T.select(rows,{status:'本次未见'}).map(r=>r.latest),[null])
  for(const {title,delta} of R.compare(texts[2],texts[3],key).rows)
   assert.equal(a.find(r=>r.title===title).delta,delta)
 })
 test(key+' validation before comparing',()=>{
  assert.throws(()=>T.build(texts.slice(0,2),key),/12/)
  assert.throws(()=>T.build(Array(13).fill(texts[0]),key),/12/)
  assert.throws(()=>T.build([...texts,texts[0]],key),/时间重复/)
  assert.throws(()=>T.build([...texts,texts[0].replace('合成','手录')],key),/混用/)
  assert.throws(()=>T.build([...texts,T.demo(key==='zhihu'?'douyin':'zhihu')[1]],key),/第 5 份 · 平台/)
  assert.throws(()=>T.build([...texts,'bad'],key),/第 5 份/)
  const manual=T.build(texts.map(x=>x.replace('合成','手录').replace('海风花店','e\u0301')),key)
  assert.equal(T.select(manual,{keyword:'E\u0301'})[0].streak,4)
  assert.equal(manual.kind,'手录')
 })
}
test('all 4095 nonempty presence patterns for 12 samples, no delta across gaps',()=>{
 let cases=0
 for(let start=1;start<4096;start+=199){
  const samples=Array.from({length:12},(_,i)=>{
   const lines=['抖音\t合成\t2026-02-01 12:'+String(i).padStart(2,'0'),'1\t基线']
   for(let m=start;m<Math.min(4096,start+199);m++)if(m&(1<<i))lines.push((m+1)+'\t'+m)
   return lines.join('\n')
  })
  for(const r of T.build(samples,'douyin').rows){
   if(r.title==='基线')continue
   const bits=Number(r.title).toString(2).padStart(12,'0')
   const n=bits.match(/^1*/)[0].length
   const count=bits.replaceAll('0','').length
   assert.equal(r.seen,count);assert.equal(r.streak,n)
   assert.equal(r.delta,n>=2?0:null)
   assert.equal(r.status,n===0?'本次未见':n>=2?'连续出现':count>1?'重新出现':'首次见到')
   cases++
  }
 }
 assert.equal(cases,4095)
})
