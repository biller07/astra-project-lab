'use strict'
const test=require('node:test'),assert=require('node:assert/strict'),F=require('./filters.js')
const base={source:'bids',dimension:'',place:'',keyword:'',recent:false}
const mixed={...base,place:'洛阳',terms:{any:'展陈，巡展',none:'保洁，物业'}}
const other={...base,source:'repos',star:{direction:'moved',minimum:1}}
const titles=['洛阳沿河巡展及展陈','合成展陈','巡展物业','洛阳展陈保洁','洛阳车站','洛阳展陈']
const areas=['河南','洛阳','洛阳','河南','巡展','洛阳']
const rows=titles.map((label,i)=>({label,area:areas[i],status:i===1?'new':'same',url:'https://example.invalid/'+i}))
const state={bids:{asof:'2026-01-01T10:00:00+08:00',previous:'2026-01-01T09:00:00+08:00',rows}}
test('title OR, exclusions, location and exact area all apply to the same entry',()=>{
 const labels=q=>rows.filter(r=>F.matches(r,q)).map(r=>r.label)
 assert.deepEqual(labels(mixed),[titles[0],titles[1],titles[5]])
 assert.deepEqual(labels({...mixed,dimension:'河南'}),[titles[0]])
 assert.deepEqual(labels({...mixed,keyword:'沿河'}),[titles[0]])
 assert.deepEqual(labels({...mixed,recent:true}),[titles[1]])
 assert.deepEqual(labels({...mixed,terms:{any:'',none:'展陈，物业'}}),[titles[4]])
 assert.deepEqual(labels({...base,keyword:'沿河,展陈'}),[])
})
test('evidence names source fields separately and never leaks failed or excluded phrases',()=>{
 assert.deepEqual(F.bidEvidence(rows[0],mixed),{placeFields:['标题'],keywordFields:[],matchedTerms:['展陈','巡展'],exactRegion:null})
 assert.deepEqual(F.bidEvidence(rows[1],mixed).placeFields,['来源地区'])
 assert.deepEqual(F.bidEvidence(rows[5],mixed).placeFields,['标题','来源地区'])
 assert.deepEqual(F.bidEvidence(rows[1],{...mixed,keyword:'展陈 洛阳'}).keywordFields,['标题与来源地区拼接'])
 assert.equal(JSON.stringify(F.bidEvidence(rows[1],mixed)).includes('巡展'),false)
 assert.equal(JSON.stringify(F.bidEvidence(rows[1],mixed)).includes('物业'),false)
})
test('normalized duplicate conditions preserve the first spelling and order',()=>{
 const a={...base,terms:{any:' 3D ,模型，3d, é ，',none:'运输'}},b={...base,terms:{any:'e\u0301,3d，模型',none:'运输'}}
 assert.deepEqual(F.merge([a],[b]),[{...base,terms:{any:'3D，模型，é',none:'运输'}}])
 assert(F.matches({label:'3d 计算'},F.rule(a)))
 assert(!F.matches({label:'3d 计算运输'},F.rule(a)))
 assert(F.matches({label:'[.+]'},F.rule({...base,terms:{any:'[.+]',none:''}})))
})
test('v3 includes legacy and Star rules, invalid data rejected without silent fallback',()=>{
 const doc=F.exportText([base,other,mixed])
 assert.equal(JSON.parse(doc).format,'local-watch/3')
 assert.deepEqual(F.parse(doc),[base,other,mixed])
 for(const legacy of ['1','2'])assert.throws(()=>F.parse(doc.replace('/3','/'+legacy)))
 for(const terms of [null,{},[],{any:'',none:''},{any:'， ,',none:''},{any:'巡展',none:'',url:'x'},
  {any:1,none:''},{any:'展陈，巡展',none:'展'},{any:'x'.repeat(81),none:''},
  {any:'1,2,3,4,5,6,7,8,9,10,11',none:''},{any:'a\u202e',none:''}])
   assert.throws(()=>F.rule({...base,terms}))
 assert.throws(()=>F.rule({...other,terms:mixed.terms}))
 assert.equal(JSON.parse(F.exportText([base])).format,'local-watch/1')
 assert.equal(JSON.parse(F.exportText([other])).format,'local-watch/2')
})
test('full-width backup of 24 conditions fits the 32 KiB reader',()=>{
 const items=Array.from({length:24},(_,i)=>({...base,keyword:String(i).padStart(90,'云'),dimension:'城'.repeat(32),place:'东'.repeat(32),terms:{any:'兰'.repeat(80),none:'海'.repeat(80)}}))
 const doc=F.exportText(items)
 assert(Buffer.byteLength(doc)<=32768)
 assert.deepEqual(F.parse(doc),items)
})
test('digest counts overlapping rules once per original link',()=>{
 const d=F.digest(state,[mixed,{...base,keyword:'沿河'}])
 assert.deepEqual([d.hits,d.unique],[4,3])
 assert.equal(d.rows[0].reasons.length,2)
 assert.match(d.rows[0].reasons[0],/排除/)
 assert.deepEqual(F.report(state,mixed).hits,3)
 assert.deepEqual(F.digest(state,[mixed],true).rows.map(r=>r.label),[titles[1]])
})
test('1296 independent combinations of text, source, prior, city and title rules',()=>{
 let count=0
 for(const place of ['','洛阳','郑州'])
 for(const dimension of ['','河南','洛阳'])
 for(const keyword of ['','沿河','展陈','洛阳'])
 for(const recent of [false,true])
 for(const prior of [false,true])
 for(const any of ['','巡展','展陈,巡展'])
 for(const none of ['','物业','物业,保洁']){
  const q=F.rule({source:'bids',place,dimension,keyword,recent,...(any||none?{terms:{any,none}}:{})})
  const reference=rows.filter(r=>{
   const searchable=r.label+' '+r.area
   if(!searchable.includes(place)||!searchable.includes(keyword))return false
   if(dimension&&r.area!==dimension)return false
   if(recent&&(!prior||r.status!=='new'))return false
   if(any&&any.split(',').every(word=>!r.label.includes(word)))return false
   return !none||none.split(',').every(word=>!r.label.includes(word))
  })
  assert.deepEqual(rows.filter(r=>F.matches(r,q,prior)),reference)
  count++
 }
 assert.equal(count,1296)
})
