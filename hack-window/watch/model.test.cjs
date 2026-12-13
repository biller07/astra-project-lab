'use strict'
const assert=require('node:assert/strict'),test=require('node:test'),M=require('./model.js')
const preset=[0,1,2]
const east='https://example.invalid/tender/41',west='https://example.invalid/tender/42'
const at=hour=>'2026-01-01T'+String(hour).padStart(2,'0')+':00:00+08:00'
const both=[[east,0],[west,0]]
test('an excerpt contains only the chosen notice as seen at that step',()=>{
 const expected=[
  '【合成公告摘录 · 只含这一条】',
  '原链接　https://example.invalid/tender/41',
  '最近所见标题　灯影巡展布置（更正）',
  '地区　东岸',
  '最近见到　2026-01-01 10:00（北京时间）',
  '当前状态　2026-01-01 11:00（北京时间）刷新失败，仅有缓存（10:00 样本），现状未知。'
 ]
 assert.deepEqual(M.pinExcerpt(2,both,east).split('\n'),expected)
 assert.equal(M.pinExcerpt(2,[[east,2]],east),expected.join('\n'))
 assert.equal(M.pinExcerpt(2,[[west,1],[east,0]],east),expected.join('\n'))
 assert.equal(M.pinExcerpt(3,both,east),[...expected.slice(0,5),
  '当前状态　2026-01-01 12:00（北京时间）本页未见，不能判定公告已撤销。'].join('\n'))
 assert.match(M.pinExcerpt(4,both,east),/最近见到　2026-01-01 13:00.*\n.*重回本页。$/)
 assert.doesNotMatch(M.pinExcerpt(0,both,east),/更正|10:00|11:00|12:00|13:00/)
 assert.doesNotMatch(M.pinExcerpt(3,both,west),/更正|东岸|41|10:00|11:00|13:00|撤销/)
})
test('no excerpt for a future, unselected, ambiguous or invented pin',()=>{
 for(const args of [[2,[],east],[0,[[east,1]],east],[3,[[east,3]],east],
   [4,[[west,0]],east],[4,both,'灯影巡展布置'],[1,both,east+'?extra'],
   [1,both,west+'\n'+east],[1,[[east,0],[east,0]],east],[5,both,west],
   [1,both,{url:east,label:'伪造字段'}],[1,[[east,0,'隐藏字段']],east]]){
  assert.throws(()=>M.pinExcerpt(...args))
 }
 const page=M.pins(1,both)
 page.rows[0].lastSeenTitle='伪造字段'
 assert.doesNotMatch(M.pinExcerpt(1,both,east),/伪造字段/)
})
test('all 300 excerpt requests isolate same-title URLs and preserve the 0.10.0 group JSON',()=>{
 const pages=[]
 let produced=0,rejected=0
 for(const a of [null,0,1,2,4])for(const b of [null,0,1,2,3,4])for(let step=0;step<5;step++){
  const selection=[[east,a],[west,b]].filter(([,start])=>start!==null)
  for(const [url,start] of [[east,a],[west,b]]){
   if(start===null||start>step){
    assert.throws(()=>M.pinExcerpt(step,selection,url))
    rejected++;continue
   }
   const result=M.pinExcerpt(step,selection,url)
   assert.equal(result,M.pinExcerpt(step,[[url,start]],url))
   const lines=result.split('\n'),isEast=url===east
   const seen=(isEast?['09','10','10','10','13']:['09','10','10','12','13'])[step]
   const now=['09','10','11','12','13'][step]
   assert.equal(lines.length,6)
   assert.equal(lines[0],'【合成公告摘录 · 只含这一条】')
   assert.equal(lines[1],'原链接　'+url)
   assert.equal(lines[2],'最近所见标题　灯影巡展布置'+(isEast&&step?'（更正）':''))
   assert.equal(lines[3],'地区　'+(isEast?'东岸':'西岸'))
   assert.equal(lines[4],'最近见到　2026-01-01 '+seen+':00（北京时间）')
   const state=step===2?'刷新失败，仅有缓存（10:00 样本），现状未知':
    isEast&&step===3?'本页未见，不能判定公告已撤销':
    isEast&&step===4&&start<4?'重回本页':isEast&&step===1&&start===0?'标题已改':'本页可见'
   assert.equal(lines[5],'当前状态　2026-01-01 '+now+':00（北京时间）'+state+'。')
   produced++
  }
  pages.push(M.pins(step,selection))
 }
 assert.deepEqual([produced,rejected],[153,147])
 const digest=require('node:crypto').createHash('sha256').update(JSON.stringify(pages)).digest('hex')
 assert.equal(digest,'95860431f1df7ddecf8c7ecaf28fe299510ada326d186e5d0fe418ce9ac2eee4')
})
test('pins follow original URLs even when the two identical titles change order',()=>{
 const initial=M.pins(0,both),next=M.pins(1,both)
 assert.deepEqual(initial.rows.map(r=>r.url),[east,west])
 assert.deepEqual(M.pinOptions(1).map(r=>r.url),[west,east])
 assert.deepEqual(initial.rows.map(r=>r.originalTitle),['灯影巡展布置','灯影巡展布置'])
 assert.deepEqual(next.rows.map(r=>r.lastSeenTitle),['灯影巡展布置（更正）','灯影巡展布置'])
 assert.equal(next.rows[0].originalTitle,initial.rows[0].originalTitle)
 assert.deepEqual(next.rows.map(r=>r.titleChanged),[true,false])
 assert.deepEqual(M.pins(1,[[west,0]]).rows,[next.rows[1]])
 assert(!JSON.stringify(M.pins(1,[[west,0]])).includes(east))
 assert.equal(M.pins().rows.length,0)
})
test('cache, missing from this page and return are three different states',()=>{
 const [cache,gap,back]=[2,3,4].map(i=>M.pins(i,both))
 assert.deepEqual([cache.attemptedAt,cache.observedAt,cache.cached],[at(11),at(10),true])
 assert.deepEqual(cache.rows.map(r=>r.lastSeenAt),[at(10),at(10)])
 assert.deepEqual(cache.rows.map(r=>r.status),['仅有缓存','仅有缓存'])
 assert.deepEqual(gap.rows.map(r=>r.lastSeenAt),[at(10),at(12)])
 assert.deepEqual(gap.rows.map(r=>r.inSample),[false,true])
 assert.equal(gap.rows[0].status,'本页未见')
 assert.match(gap.scope,/不能判定撤回/)
 assert.equal(gap.rows[0].lastSeenTitle,cache.rows[0].lastSeenTitle)
 assert.equal(gap.sampleSize,1)
 assert.deepEqual(back.rows.map(r=>r.returned),[true,false])
 assert.equal(back.rows[0].status,'重回本页')
 assert.equal(back.rows[0].pinnedAt,at(9))
 assert.equal(back.rows[0].lastSeenAt,at(13))
 assert.equal(M.pins(4,[[east,4]]).rows[0].returned,false)
})
test('pinning from cache retains the observed title and never invents a sample',()=>{
 const pick=[[east,2]],row=M.pins(2,pick).rows[0]
 assert.deepEqual([row.pinnedAt,row.pinnedFrom,row.lastSeenAt],[at(11),at(10),at(10)])
 assert.equal(row.originalTitle,'灯影巡展布置（更正）')
 assert.equal(row.titleChanged,false)
 assert.deepEqual(M.pins(1,pick),M.pins(1))
 assert.equal(M.pins(3,pick).rows[0].lastSeenAt,at(10))
 assert.equal(M.pins(4,pick).rows[0].originalTitle,row.originalTitle)
 const choices=M.pinOptions(2)
 choices[0].url='modified'
 assert.deepEqual(M.pinOptions(2),M.pinOptions(1))
})
test('150 combinations of pin times and replay steps use only visible evidence',()=>{
 const seen=new Map([[east,[0,1,4]],[west,[0,1,3,4]]])
 let count=0
 for(const a of [null,0,1,2,4])for(const b of [null,0,1,2,3,4])for(let i=0;i<5;i++){
  const selection=[[east,a],[west,b]].filter(([,start])=>start!==null)
  const doc=M.pins(i,selection)
  assert.equal(doc.format,'hack-window-pins/1')
  assert.equal(doc.kind,'合成')
  assert.equal(doc.attemptedAt,at(i+9))
  assert.equal(doc.observedAt,at([9,10,10,12,13][i]))
  assert.equal(doc.cached,i===2)
  assert.deepEqual(doc.rows.map(r=>r.url),selection.filter(([,start])=>start<=i).map(([url])=>url))
  for(const row of doc.rows){
   const history=seen.get(row.url)
   const start=row.url===east?a:b
   assert.equal(row.pinnedAt,at(start+9))
   assert.equal(row.pinnedFrom,at(9+history.filter(s=>s<=start).at(-1)))
   assert.equal(row.lastSeenAt,at(9+history.filter(s=>s<=i).at(-1)))
   assert.equal(row.inSample,history.includes(i===2?1:i))
   assert.equal(row.titleChanged,row.url===east&&start===0&&i>0)
   assert.equal(row.returned,row.url===east&&i===4&&start<4)
  }
  count++
 }
 assert.equal(count,150)
})
test('pins reject missing, unknown or duplicate links and non-fixture times',()=>{
 for(const step of [-1,5,null,'1',1.5])assert.throws(()=>M.pins(step))
 for(const input of [null,{},[east],[[east,0,'custom']],[[east,3]],[[east,'1']],
  [[west,0],[west,1]],[[east+'?extra',0]],[['灯影巡展布置',0]]])assert.throws(()=>M.pins(4,input))
})
test('no sample, zero hits and a cached zero are distinguishable',()=>{
 const [a,b,c,d]=[0,1,2,3].map(n=>M.recovery(n))
 assert.deepEqual([a,b,c,d].map(x=>x.state),['unavailable','baseline','cached','compared'])
 assert.deepEqual([a,b,c,d].map(x=>x.hits),[null,0,0,1])
 assert.deepEqual([a,b,c,d].map(x=>x.changes),[null,null,null,1])
 assert.deepEqual([a,b,c,d].map(x=>x.sampleSize),[null,3,3,3])
 assert.equal(a.observedAt,null)
 assert.equal(c.observedAt,b.attemptedAt)
 assert.equal(c.cached,true)
 assert.equal(d.comparedWith,b.observedAt)
 assert.equal(d.rows[0].status,'new')
 assert.equal(d.rows[0].previousTitle,null)
})
test('waiting for longer source limits can cross midnight in Beijing',()=>{
 for(const [cause,minutes,expected] of [
  ['connection',30,'2026-01-01T11:30:00+08:00'],
  ['limit',720,'2026-01-01T23:00:00+08:00'],
  ['overnight',900,'2026-01-02T02:00:00+08:00']]){
  const cached=M.recovery(2,cause,'巡展'),done=M.recovery(3,cause,'巡展')
  assert.equal(cached.waitMinutes,minutes)
  assert.equal(cached.retryAt,expected)
  assert.equal(done.observedAt,expected)
  assert.equal(done.comparedWith,cached.observedAt)
  assert.equal(done.retryAt,null)
  assert.deepEqual(done.rows.map(x=>x.status),['new','changed'])
  assert.equal(done.rows[1].previousTitle,'成都城市记忆巡展')
  assert.deepEqual(done.missing.map(x=>x.label),['郑州工艺巡展展台'])
  assert.equal(done.missing[0].observedAt,done.comparedWith)
 }
})
test('48 recovery views preserve timing, sample identity and provenance',()=>{
 for(const fault of ['connection','limit','overnight'])for(const word of ['春日','巡展','牡丹','']){
  for(let step=0;step<4;step++){
   const doc=M.recovery(step,fault,word)
   assert.equal(doc.kind,'合成')
   assert.equal(doc.attempts.length,step+1)
   assert.equal(doc.attemptedAt,doc.attempts.at(-1).time)
   assert.equal(doc.observedAt,doc.attempts.filter(x=>!x.error).at(-1)?.time??null)
   assert.equal(doc.hits,step?doc.rows.length:null)
   assert(doc.rows.every(r=>r.label.includes(word)&&r.observedAt===doc.observedAt))
   assert([...doc.rows,...doc.missing].every(r=>r.url.startsWith('https://example.invalid/')))
   assert(doc.missing.every(old=>!doc.rows.some(r=>r.url===old.url)))
   assert.equal(doc.changes,step===3?doc.rows.filter(x=>x.status!=='same').length:null)
   assert.equal(doc.cached,step===2)
  }
 }
})
test('recovery accepts only fixed synthetic choices',()=>{
 for(const args of [[4],[null],['1'],[1,'custom'],[2,'limit','replacement']]){
  assert.throws(()=>M.recovery(...args))
 }
})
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
test('notice selection shows where a city matched and all failed checks',()=>{
 const doc=M.bids()
 assert.deepEqual(doc.stages,{total:8,area:6,topic:5,accepted:3})
 assert.deepEqual(doc.rows.filter(r=>r.accepted).map(r=>r.placeFields),[['标题'],['来源地区'],['标题','来源地区']])
 assert.deepEqual(doc.rows.at(-1).failures,['标题和来源地区都没有「洛阳」','标题未含所选主题','标题含排除词「保洁」'])
 assert.deepEqual(M.bids('洛阳','河南').stages,{total:8,area:3,topic:2,accepted:1})
 assert.equal(M.bids('洛阳','河南','展陈，巡展',false).stages.accepted,2)
 for(const args of [['bad'],['','bad'],['','','bad'],['','','展陈',1],['','','展陈',true,'bad']])assert.throws(()=>M.bids(...args))
})
test('288 independent notice combinations, cumulative counts and filtered exports',()=>{
 let cases=0
 for(const place of ['洛阳','郑州',''])for(const area of ['河南','洛阳','郑州',''])
 for(const topic of ['展陈，巡展','展陈','巡展','导览'])for(const exclude of [false,true])
 for(const show of ['all','accepted','rejected']){
  const doc=M.bids(place,area,topic,exclude,show)
  const original=M.bids().rows
  const local=original.filter(r=>(!place||r.label.includes(place)||r.area.includes(place))&&(!area||r.area===area))
  const withTopic=local.filter(r=>topic.split('，').some(t=>r.label.includes(t)))
  const final=withTopic.filter(r=>!exclude||!/物业|保洁/.test(r.label))
  assert.equal(doc.kind,'合成')
  assert.deepEqual(doc.stages,{total:8,area:local.length,topic:withTopic.length,accepted:final.length})
  assert.deepEqual(doc.rows.map(r=>r.url),original.filter(r=>show==='all'||final.includes(r)===(show==='accepted')).map(r=>r.url))
  for(const r of doc.rows){
   assert.equal(r.accepted,final.some(x=>x.url===r.url))
   assert.equal(r.accepted,r.failures.length===0)
  }
  cases++
 }
 assert.equal(cases,288)
})
