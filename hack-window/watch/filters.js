'use strict'
const WatchFilters=(()=>{
 const format='local-watch/1',starFormat='local-watch/2',termsFormat='local-watch/3'
 const limit=24
 const fail=msg=>{throw new Error(msg)}
 const normalize=s=>s.trim().normalize('NFC')
 const fold=s=>normalize(s).toLowerCase()
 function shape(obj,keys){
  if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).length!==keys.length||
     !keys.every(k=>Object.hasOwn(obj,k)))fail('文件结构与关注条件不符。')
 }
 function field(s,n){
  if(typeof s!=='string'||s.length>n||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufffd\ud800-\udfff]/u.test(s))
   fail('条件超长或包含无效文字。')
  const text=normalize(s)
  if(text.length>n)fail('条件文字过长。')
  return text
 }
 const names={up:'上升',down:'下降',moved:'增减',zero:'持平',unpaired:'无对照'}
 function starCondition(raw){
  shape(raw,['direction','minimum'])
  const {direction,minimum}=raw
  if(typeof direction!=='string'||!Object.hasOwn(names,direction)||!Number.isSafeInteger(minimum)||
    (['zero','unpaired'].includes(direction)?minimum!==0:minimum<1||minimum>999999999))
   fail('星数变化条件无效。')
  return {direction,minimum}
 }
 function starDelta(row,prior=true){
  return prior&&['same','changed'].includes(row.status)&&Number.isSafeInteger(row.delta)?row.delta:null
 }
 function starMatch(row,condition,prior){
  const d=starDelta(row,prior),{direction,minimum}=condition
  if(direction==='unpaired')return d===null
  if(d===null)return false
  if(direction==='zero')return d===0
  if(direction==='up')return d>=minimum
  if(direction==='down')return d<=-minimum
  return direction==='moved'&&Math.abs(d)>=minimum
 }
 function starOrder(list,order,prior){
  if(!['source','desc','asc'].includes(order))fail('未知的排序方式。')
  const rows=list.slice()
  if(order==='source'||!prior)return rows
  return rows.sort((a,b)=>{
   const x=starDelta(a),y=starDelta(b)
   if(x===null||y===null)return Number(x===null)-Number(y===null)
   return order==='desc'?y-x:x-y
  })
 }
 function starSummary(s){
  const prior=!!s.previous
  const seconds=(Date.parse(s.asof)-Date.parse(s.previous))/1000
  const out={intervalSeconds:prior&&Number.isSafeInteger(seconds)&&seconds>0?seconds:null,
   cached:!!s.error,up:0,down:0,zero:0,unpaired:0}
  for(const row of s.rows||[]){
   const d=starDelta(row,prior)
   out[d===null?'unpaired':d>0?'up':d<0?'down':'zero']++
  }
  return out
 }
 function tokens(value){
  const text=field(value,80)
  if(!text)return []
  const seen=new Map()
  for(const raw of text.split(/[,，]/)){
   const term=normalize(raw)
   if(term&&!seen.has(fold(term)))seen.set(fold(term),term)
  }
  if(!seen.size)fail('请填入词语或清空输入，不能只填逗号。')
  if(seen.size>10)fail('包含词和排除词每栏最多 10 个。')
  return [...seen.values()]
 }
 function titleTerms(raw){
  shape(raw,['any','none'])
  const any=tokens(raw.any),none=tokens(raw.none)
  if(!any.length&&!none.length)fail('请至少填一个标题词。')
  if(any.length&&any.every(word=>none.some(skip=>fold(word).includes(fold(skip)))))
   fail('所有包含词都会被排除，请调整条件。')
  return {any:any.join('，'),none:none.join('，')}
 }
 function termKey(t){
  return t?['any','none'].map(k=>tokens(t[k]).map(fold).sort()):null
 }
 function titleHits(row,terms){
  const label=fold(row.label)
  const hits=phrase=>tokens(phrase).filter(word=>label.includes(fold(word)))
  return {any:hits(terms.any),none:hits(terms.none)}
 }
 function bidEvidence(row,q){
  const label=fold(row.label),area=fold(row.area||'')
  function where(value){
   if(!value)return []
   const word=fold(value),fields=[]
   if(label.includes(word))fields.push('标题')
   if(area.includes(word))fields.push('来源地区')
   if(!fields.length&&(label+' '+area).includes(word))fields.push('标题与来源地区拼接')
   return fields
  }
  return {placeFields:where(q.place),keywordFields:where(q.keyword),
   matchedTerms:q.terms?titleHits(row,q.terms).any:[],exactRegion:q.dimension||null}
 }
 function rule(raw){
  const hasStar=raw!=null&&Object.hasOwn(raw,'star')
  const hasTerms=raw!=null&&Object.hasOwn(raw,'terms')
  shape(raw,['source','dimension','place','keyword','recent',...(hasStar?['star']:[]),...(hasTerms?['terms']:[])])
  const {source,recent}=raw
  if(!['repos','bids'].includes(source)||typeof recent!=='boolean')fail('来源或变化范围无效。')
  const place=field(raw.place,32),dimension=field(raw.dimension,32),keyword=field(raw.keyword,90)
  if(source==='repos'&&place)fail('仓库不可指定城市。')
  if(hasStar&&source!=='repos')fail('星数条件只用于仓库。')
  if(hasTerms&&source!=='bids')fail('标题词分组只用于公告。')
  return {source,dimension,place,keyword,recent,...(hasStar?{star:starCondition(raw.star)}:{}),...(hasTerms?{terms:titleTerms(raw.terms)}:{})}
 }
 function signature(q){return JSON.stringify([q.source,fold(q.dimension),fold(q.place),fold(q.keyword),q.recent,q.star?.direction,q.star?.minimum,termKey(q.terms)])}
 function merge(existing,incoming){
  if(!Array.isArray(incoming)||incoming.length>limit)fail('最多保存 24 组条件。')
  const out=new Map()
  for(const item of [...existing,...incoming]){
   const q=rule(item),id=signature(q)
   if(!out.has(id))out.set(id,q)
  }
  if(out.size>limit)fail('合并后超过 24 组，原条件已保留。')
  return [...out.values()]
 }
 function parse(text){
  if(typeof text!=='string'||text.length>32768)fail('关注条件文件过大。')
  let body
  try{body=JSON.parse(text.replace(/^\ufeff/,''))}catch{fail('无法读取 JSON。')}
  shape(body,['format','rules'])
  if(![format,starFormat,termsFormat].includes(body.format)||!Array.isArray(body.rules)||
     (body.format!==termsFormat&&body.rules.some(q=>q&&Object.hasOwn(q,'terms')))||
     (body.format===format&&body.rules.some(q=>q&&Object.hasOwn(q,'star'))))fail('请使用信息观察台导出的关注条件。')
  return merge([],body.rules)
 }
 function exportText(items){
  const rules=merge([],items)
  return JSON.stringify({format:rules.some(q=>q.terms)?termsFormat:rules.some(q=>q.star)?starFormat:format,rules},null,2)
 }
 const changed=r=>r.status==='new'||r.status==='missing'||r.status==='changed'||!!r.delta
 function matches(row,q,prior=true){
  if(q.terms){
   const {any,none}=titleHits(row,q.terms)
   if(none.length||(q.terms.any&&!any.length))return false
  }
  const dim=q.source==='bids'?row.area:row.language
  const hay=fold(row.label+' '+(dim||''))
  return (!q.dimension||fold(dim||'')===fold(q.dimension))&&
   (!q.place||hay.includes(fold(q.place)))&&(!q.keyword||hay.includes(fold(q.keyword)))&&
   (!q.recent||(prior&&changed(row)))&&(!q.star||starMatch(row,q.star,prior))
 }
 function report(state,q){
  const s=state[q.source]
  if(!s?.asof||!Array.isArray(s.rows))return null
  const rows=s.rows.filter(r=>matches(r,q,!!s.previous))
  return {asof:s.asof,error:!!s.error,baseline:!s.previous,hits:rows.length,
   changes:s.previous?rows.filter(changed).length:null}
 }
 function describe(q){
  return [q.source==='bids'?'公告':'GitHub',q.dimension||(q.source==='bids'?'全国':'全部语言'),
   q.place?'地区含「'+q.place+'」':'',q.keyword?'关键词「'+q.keyword+'」':'',q.terms?.any?'标题任含「'+q.terms.any+'」':'',
   q.terms?.none?'标题排除「'+q.terms.none+'」':'',q.recent?'只看变化':'',
   q.star?'Star '+names[q.star.direction]+(q.star.minimum?'至少 '+q.star.minimum+' 颗':''):''].filter(Boolean).join(' · ')
 }
 // Only the current sample participates. A matching link carries each reason once.
 function digest(state,items,onlyChanges=false){
  const rules=merge([],items),groups=[],rows=[]
  for(const source of ['bids','repos']){
   const active=rules.filter(q=>q.source===source)
   if(!active.length)continue
   const s=state[source],ok=!!s?.asof&&Array.isArray(s.rows)
   const available=ok?s.rows:[],hasPrior=ok&&!!s.previous
   const group={
    source,asof:ok?s.asof:null,previous:hasPrior?s.previous:null,
    sampleSize:ok?available.length:null,ruleCount:active.length,
    state:!ok?'unavailable':s.error?'cached':hasPrior?'compared':'baseline',
    metric:source==='bids'?'地方公开招标最新页样本':'三维建模主题仓库累计 Star',
    unique:0,hits:0,changes:hasPrior?0:null
   }
   const seen=new Set()
   for(const entry of available){
    if(!entry.url||seen.has(entry.url))continue
    seen.add(entry.url)
    const isChange=hasPrior&&changed(entry)
    if(onlyChanges&&!isChange)continue
    const reasons=active.filter(q=>matches(entry,q,hasPrior)).map(describe)
    if(!reasons.length)continue
    const row={source,observedAt:s.asof,label:entry.label,url:entry.url,
     status:hasPrior?entry.status:'baseline',reasons}
    if(source==='bids'){
     row.area=entry.area||null;row.published=entry.published||null
    }else{
     row.language=entry.language||null;row.stars=entry.stars
     row.starDelta=starDelta(entry,hasPrior)
    }
    rows.push(row)
    group.unique++;group.hits+=reasons.length
    if(isChange)group.changes++
   }
   groups.push(group)
  }
  return {format:'local-watch-digest/1',onlyChanges,
   scope:'仅本次成功样本。按来源和原链接去重，未收录仅上次可见的条目。首次采样的变化未知。Star 不代表搜索量。',
   groups,unique:rows.length,hits:groups.reduce((n,g)=>n+g.hits,0),rows}
 }
 return {rule,titleTerms,bidEvidence,signature,merge,parse,exportText,changed,matches,report,describe,digest,limit,starOrder,starSummary,starDelta}
})()
if(typeof module!=='undefined')module.exports=WatchFilters
