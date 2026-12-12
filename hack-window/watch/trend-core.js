'use strict'
const RankTrend=(()=>{
 const reader=typeof module!=='undefined'?require('./rank-core.js'):RankCompare
 function build(texts,key) {
  if(!Array.isArray(texts)||texts.length<3||texts.length>12)throw Error('请选择 3 至 12 份样本。')
  const samples=Array.from(texts,(text,i)=>{
   try{return reader.parse(text,key)}catch(e){throw Error('第 '+(i+1)+' 份 · '+e.message)}
  }).sort((a,b)=>a.asof.localeCompare(b.asof))
  const kind=samples[0].kind, n=samples.length, all=new Map()
  samples.forEach(({kind:type,asof,rows},i)=>{
   if(type!==kind)throw Error('手录和合成样本不能混用。')
   if(i&&asof===samples[i-1].asof)throw Error('采样时间重复，请每分钟只保留一份。')
   for(const {rank,heat,title} of rows){
    if(!all.has(title))all.set(title,Array(n).fill(null))
    all.get(title)[i]={rank,heat}
   }
  })
  const rows=Array.from(all,([title,history])=>{
   const present=history.filter(Boolean)
   let streak=0
   while(streak<n&&history[n-1-streak])streak++
   const latest=history[n-1]?.rank??null,previous=history[n-2]?.rank??null
   const delta=streak>=2?previous-latest:null
   const status=streak===0?'本次未见':streak>=2?'连续出现':present.length===1?'首次见到':'重新出现'
   return {title,history,seen:present.length,streak,best:Math.min(...present.map(x=>x.rank)),latest,delta,status}
  })
  return {source:reader.sources[key].name,sourceEntry:reader.sources[key].url,kind,
   scope:'样本按北京时间先后排列，间隔可不同。连续次数从最近一次往前数。仅最后两份均有记录才计算名次变化，正数为上升。未见不等于下榜。热度原样保留，无法推算搜索量。未经平台核验。',
   samples:samples.map(x=>({asof:x.asof,size:x.rows.length})),rows}
 }
 function select(report,{keyword='',status='',order='latest'}={}){
  const match=keyword.trim().normalize('NFC').toLowerCase()
  const latest=(a,b)=>(a.latest??10000)-(b.latest??10000)
  return report.rows.filter(r=>(!status||r.status===status)&&r.title.toLowerCase().includes(match))
    .sort((a,b)=>(order==='streak'?b.streak-a.streak:
     order==='seen'?b.seen-a.seen:order==='delta'?(b.delta??-10000)-(a.delta??-10000):0)||latest(a,b)||b.seen-a.seen||a.best-b.best)
 }
 function demo(key){
  const prefix=reader.sources[key].name+'\t合成\t2026-01-01 '
  return [...reader.demo(key),prefix+'11:30\n1\t雨后的樱树\n2\t星星收集站\n3\t海风花店\t25万',
   prefix+'14:00\n1\t海风花店\t42万\n2\t山顶的猫\n3\t星星收集站\n4\t北岸灯塔\n5\t雨后的樱树\t10.2万']
 }
 return {build,select,demo}
})()
if(typeof module!=='undefined')module.exports=RankTrend
