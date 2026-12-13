'use strict'
const WatchLesson=((F,R,T)=>{
 const stamp=hour=>'2026-01-01T'+hour+':00:00+08:00'
 const notice=(id,label,area)=>({url:'https://example.invalid/tender/'+id,label,area,published:'2025-12-31'})
 const project=(id,language,stars)=>({url:'https://example.invalid/model/'+id,label:'atelier/'+id,language,stars})
 const still=notice(11,'洛阳河岸灯影展陈','河南')
 const prior=notice(12,'郑州工艺巡展展台','河南')
 const other=notice(13,'成都城市记忆巡展','四川')
 const added=notice(14,'洛阳春日巡展布置','河南')
 const examples={
  bids:[[still,prior,other],[added,{...other,label:other.label+'（更正）'},still]],
  repos:[[project('fold','Swift',45),project('petal','Python',29),project('vase','Swift',90)],
         [project('fold','Swift',48),project('petal','Python',29),project('vase','Swift',88)]]
 }
 const base={source:'bids',dimension:'',keyword:'',place:'',recent:false}
 const options=[
  ['地区含洛阳',{...base,place:'洛阳'}],
  ['主题含巡展',{...base,keyword:'巡展'}],
  ['Swift 仓库',{...base,source:'repos',dimension:'Swift'}],
  ['全国公告',{...base}],
  ['全部仓库',{...base,source:'repos'}]
 ]
 function sample(source,phase,pair=examples[source]){
  const [old,next]=pair,first=phase===0
  const rows=(first?old:next).map(item=>{
   const before=old.find(x=>x.url===item.url)
   const status=first?'baseline':!before?'new':before.label!==item.label?'changed':'same'
   const row={...item,status}
   if(!first&&before&&source==='repos')row.delta=item.stars-before.stars
   return row
  })
  return {rows,asof:stamp(first?'09':'10'),previous:first?null:stamp('09'),
   previousRows:first?[]:old.map(x=>({...x})),error:phase===2&&source==='bids'?'simulated':null}
 }
 function combine(phase,selection,recent){
  if(![0,1,2].includes(phase))throw Error('请选择示例时刻')
  const state={bids:sample('bids',phase),repos:sample('repos',phase)}
  const rules=selection.map(i=>options[i][1])
  const doc=F.digest(state,rules,recent)
  for(const row of doc.rows){
   const old=state[row.source].previousRows.find(x=>x.url===row.url)
   if(row.status==='changed'&&old)row.priorTitle=old.label
   if(row.source==='repos'&&old)row.priorStars=old.stars
  }
  const absent=[]
  for(const group of doc.groups){
   const s=state[group.source]
   for(const row of s.previousRows){
    if(s.rows.some(x=>x.url===row.url))continue
    if(rules.some(q=>q.source===group.source&&F.matches(row,q)))absent.push({...row,source:group.source,observedAt:s.previous})
   }
  }
  return {...doc,format:'hack-window-synthetic/1',kind:'合成',phase,
   note:'全为虚构样本和示例链接。仅上次出现的条目单列，未计入本次命中。',absent,
   selected:selection.map(i=>options[i][0])}
 }
 // Use separate synthetic snapshots so the overlap lesson keeps its original counts.
 const starPair=[
  [...examples.repos[0],project('cloud','Go',60),project('cedar','Swift',23),project('wave','Rust',12)],
  [...examples.repos[1],project('paper','Go',72),project('cloud','Go',63),project('cedar','Swift',17),project('wave','Rust',21)]
 ].map(set=>set.sort((a,b)=>b.stars-a.stars))
 function stars(phase=1,order='source',direction='all',minimum=1){
  if(![0,1,2].includes(phase))throw Error('请选择示例时刻')
  const data=sample('repos',phase,starPair)
  if(phase===2)data.error='simulated'
  const criterion=direction==='all'?{}:{star:{direction,minimum:['zero','unpaired'].includes(direction)?0:minimum}}
  const q=F.rule({...base,source:'repos',...criterion})
  const prior=!!data.previous
  const selected=data.rows.filter(row=>F.matches(row,q,prior))
  const rows=F.starOrder(selected,order,prior).map(row=>{
   const before=data.previousRows.find(r=>r.url===row.url)
   return {...row,priorStars:before?.stars??null,delta:F.starDelta(row,prior)}
  })
  return {format:'hack-window-stars/1',kind:'合成',source:'GitHub',
   scope:'仅虚构仓库。增量为本次累计 Star 减去上次累计 Star。缺少对照记为 null。Star 不能换算为搜索量。',
   attempted:stamp(['09','10','11'][phase]),asof:data.asof,previous:data.previous,
   summary:F.starSummary(data),sampleSize:data.rows.length,order,filter:q.star||null,rows}
 }
 function series(key){
  if(key==='douyin')return T.demo(key)
  if(key!=='zhihu')throw Error('未知榜单')
  const prefix='知乎\t合成\t2026-01-01 '
  return [prefix+'09:00\n1\t为什么浪花是白的\n2\t雨后怎样拍倒影\n3\t怎样给纸船配重\n4\t星星有几种颜色',
   prefix+'10:00\n1\t怎样给纸船配重\n2\t相机怎样拍云海\n3\t为什么浪花是白的\n4\t星星有几种颜色',
   prefix+'11:30\n1\t相机怎样拍云海\n2\t星星有几种颜色\n3\t怎样给纸船配重',
   prefix+'14:00\n1\t怎样给纸船配重\n2\t雨后怎样拍倒影\n3\t星星有几种颜色\n4\t白天能看到月亮吗\n5\t相机怎样拍云海']
 }
 function ranking(key){
  const [a,b]=series(key)
  return R.compare(a,b,key)
 }
 function trend(key='douyin',limit=3,status=''){
  if(![2,3].includes(limit))throw Error('请选第三次的样本范围')
  if(!['','连续出现','重新出现','首次见到','本次未见'].includes(status))throw Error('请选择出现状态')
  const inputs=series(key)
  inputs[2]=inputs[2].split('\n').slice(0,limit+1).join('\n')
  const data=T.build(inputs,key)
  const pair=new Map(R.compare(inputs[2],inputs[3],key).rows.map(r=>[r.title,r]))
  const rows=T.select(data,{status}).map(r=>({...r,pairStatus:pair.get(r.title)?.status??null}))
  return {...data,format:'hack-window-trend/1',filter:{status},thirdLimit:limit,
   titleCount:data.rows.length,rows,lesson:'合成样本。最后两份中的新见可能是四次中的重新出现。两次均未见时 pairStatus 为空。'}
 }
 // Each stage compares the same eight records. Do not count rejected reasons as records.
 const tenders=[
  notice(31,'洛阳沿河巡展及展陈','河南'),
  notice(32,'城市记忆展陈','洛阳'),
  notice(33,'巡展物业服务','洛阳'),
  notice(34,'洛阳展陈保洁','河南'),
  notice(35,'洛阳车站导览','河南'),
  notice(36,'洛阳老街展陈','洛阳'),
  notice(37,'郑州城南巡展','郑州'),
  notice(38,'老街导览与保洁','郑州')
 ]
 function bids(place='洛阳',dimension='',topic='展陈，巡展',exclude=true,show='all'){
  if(!['','洛阳','郑州'].includes(place)||!['','河南','洛阳','郑州'].includes(dimension)||
    !['展陈，巡展','展陈','巡展','导览'].includes(topic)||typeof exclude!=='boolean'||
    !['all','accepted','rejected'].includes(show))throw Error('请使用示例中的公告条件。')
  const q=F.rule({...base,source:'bids',place,dimension,terms:{any:topic,none:exclude?'物业，保洁':''}})
  const stages={total:tenders.length,area:0,topic:0,accepted:0}
  const rows=[]
  for(const entry of tenders){
   const e=F.bidEvidence(entry,q)
   const excluded=exclude?['物业','保洁'].filter(word=>entry.label.includes(word)):[]
   const failures=[]
   if(place&&!e.placeFields.length)failures.push('标题和来源地区都没有「'+place+'」')
   if(dimension&&entry.area!==dimension)failures.push('来源地区不等于「'+dimension+'」')
   if(!failures.length)stages.area++
   if(!e.matchedTerms.length)failures.push('标题未含所选主题')
   if(!failures.length)stages.topic++
   if(excluded.length)failures.push('标题含排除词「'+excluded.join('、')+'」')
   const accepted=F.matches(entry,q)
   if(accepted!==(failures.length===0))throw Error('筛选结果和解释不一致。')
   if(accepted)stages.accepted++
   if(show==='all'||show===(accepted?'accepted':'rejected')){
    rows.push({...entry,accepted,failures,matchedTerms:e.matchedTerms,placeFields:e.placeFields,excluded})
   }
  }
  return {format:'hack-window-bids/1',kind:'合成',asof:stamp('10'),query:q,show,stages,rows,
   scope:'虚构公告。按地区、主题、排除词依次筛选。地名出现不能证明项目实施地。来源地区按样本原值精确匹配。'}
 }
 // In this independent exercise, only a successful attempt can replace a sample.
 function recovery(step=2,failure='connection',keyword='春日'){
  if(![0,1,2,3].includes(step)||!['connection','limit','overnight'].includes(failure)||
     !['春日','巡展','牡丹',''].includes(keyword))throw Error('请选择练习中的时刻、故障和关键词。')
  const interval=failure==='connection'?30:Math.max(12*60,failure==='overnight'?15*60:0)
  const later=(time,minutes)=>{
   const date=new Date(Date.parse(time)+(minutes+480)*60000)
   return date.toISOString().slice(0,19)+'+08:00'
  }
  const recoveryTime=later(stamp('11'),interval)
  const events=[
   {time:stamp('09'),error:'connection'},
   {time:stamp('10'),sample:0},
   {time:stamp('11'),error:failure},
   {time:recoveryTime,sample:1}
  ]
  const attempts=events.slice(0,step+1)
  const last=attempts[step]
  const successes=attempts.filter(x=>!x.error)
  const good=successes[successes.length-1]
  const current=good?{...sample('bids',good.sample),asof:good.time,
    previous:successes.length>1?successes[0].time:null,error:last.error||null}:{}
  const result=F.digest({bids:current},[{...base,keyword}])
  const group=result.groups[0]
  const missing=group.previous?current.previousRows.filter(old=>
    F.matches(old,{...base,keyword})&&!current.rows.some(row=>row.url===old.url)).map(row=>({...row,observedAt:group.previous})):[]
  const rows=result.rows.map(row=>({...row,previousTitle:group.previous?
    current.previousRows.find(x=>x.url===row.url)?.label??null:null}))
  return {format:'hack-window-recovery/1',kind:'合成',step,keyword,state:group.state,
   attemptedAt:last.time,observedAt:group.asof,comparedWith:group.previous,
   cached:group.state==='cached',sampleSize:group.sampleSize,hits:good?group.unique:null,
   changes:group.changes,rows,missing,attempts,
   waitMinutes:last.error?(step===0?30:interval):null,
   retryAt:last.error?(step===0?later(last.time,30):recoveryTime):null,
   scope:'虚构公告。变化只统计本次命中的新见或标题更新。仅上次出现的公告另列，未见无法证明撤销。'}
 }
 // A failed request has no rows of its own. A successful page can omit a saved URL.
 const east=notice(41,'灯影巡展布置','东岸'),west=notice(42,east.label,'西岸')
 const revised={...east,label:'灯影巡展布置（更正）'}
 const pinSamples=[[east,west],[west,revised],null,[west],[revised,west]]
   .map((rows,i)=>({time:stamp(String(9+i).padStart(2,'0')),rows}))
 function pinFrame(step){
  if(!Number.isInteger(step)||step<0||step>=pinSamples.length)throw Error('请选择示例时刻')
  return pinSamples.slice(0,step+1).filter(sample=>sample.rows!==null).at(-1)
 }
 // Keep unselected choices out of the exported brief. Never accept supplied titles or times.
 function pinOptions(step=0){
  return pinFrame(step).rows.map(({url,label,area})=>({url,label,area}))
 }
 function pins(step=0,selection=[]){
  const current=pinFrame(step),attempt=pinSamples[step],cached=attempt!==current
  const rows=[],seen=new Set()
  if(!Array.isArray(selection))throw Error('请选择练习中的公告')
  for(const choice of selection){
   if(!Array.isArray(choice)||choice.length!==2)throw Error('请选择练习中的公告')
   const [url,start]=choice,source=pinFrame(start)
   const original=source.rows.find(r=>r.url===url)
   if(!original||seen.has(url))throw Error('收藏链接重复或不在当时的样本中')
   seen.add(url)
   if(start>step)continue // Reviewing an earlier sample must not expose a later pin.
   const history=pinSamples.slice(pinSamples.indexOf(source),step+1).filter(s=>s.rows!==null)
   const match=s=>s.rows.find(r=>r.url===url)
   const last=history.filter(match).at(-1),latest=match(last)
   const inSample=last===current,titleChanged=original.label!==latest.label
   const returned=inSample&&history.length>1&&!match(history.at(-2))
   const status=cached?'仅有缓存':!inSample?'本页未见':returned?'重回本页':titleChanged?'标题已改':'本页可见'
   rows.push({url,area:original.area,pinnedAt:pinSamples[start].time,pinnedFrom:source.time,
    originalTitle:original.label,lastSeenAt:last.time,lastSeenTitle:latest.label,
    inSample,titleChanged,returned,status})
  }
  return {format:'hack-window-pins/1',kind:'合成',step,attemptedAt:attempt.time,
   observedAt:current.time,cached,sampleSize:current.rows.length,rows,
   scope:'虚构公告。按原链接识别。最近见到只取含该链接的成功样本。缓存不能确认现状，本页未见不能判定撤回。'}
 }
 // Rebuild the selected snapshot. Only these six visible lines can enter a text file.
 function pinExcerpt(step,selection,url){
  const page=pins(step,selection)
  const row=page.rows.find(r=>r.url===url)
  if(!row)throw Error('请选择当前时刻已收藏的一条公告')
  const when=stamp=>stamp.slice(0,16).replace('T',' ')
  const status=page.cached?'刷新失败，仅有缓存（'+page.observedAt.slice(11,16)+' 样本），现状未知':
   !row.inSample?'本页未见，不能判定公告已撤销':row.status
  return ['【合成公告摘录 · 只含这一条】',
   '原链接　'+row.url,
   '最近所见标题　'+row.lastSeenTitle,
   '地区　'+row.area,
   '最近见到　'+when(row.lastSeenAt)+'（北京时间）',
   '当前状态　'+when(page.attemptedAt)+'（北京时间）'+status+'。'
  ].join('\n')
 }
 return {combine,ranking,stars,trend,bids,recovery,pins,pinOptions,pinExcerpt,choices:options.map(x=>x[0])}
})(typeof module==='undefined'?WatchFilters:require('./filters.js'),typeof module==='undefined'?RankCompare:require('./rank-core.js'),typeof module==='undefined'?RankTrend:require('./trend-core.js'))
if(typeof module!=='undefined')module.exports=WatchLesson
