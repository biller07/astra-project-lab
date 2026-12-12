'use strict'
const RankCompare = (() => {
 const sources = Object.freeze({
  douyin: {name:'抖音',url:'https://www.douyin.com/hot'},
  zhihu: {name:'知乎',url:'https://www.zhihu.com/hot'}
 })
 const fail = message => {throw new Error(message)}
 function parse(text, key) {
  if (!Object.hasOwn(sources,key)) fail('请选择抖音或知乎。')
  if (typeof text !== 'string' || text.length > 64000) fail('最多 64,000 个字符。')
  const lines=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').replace(/\n+$/,'').split('\n')
  const header=lines.shift().split('\t')
  if (header.length!==3) fail('首行请用制表符分隔平台、数据类型和北京时间。')
  const [name,kind,stamp]=header
  if (name!==sources[key].name) fail('平台应为'+sources[key].name+'。')
  if (!['合成','手录'].includes(kind)) fail('数据类型只接受「合成」或「手录」。')
  if (!/^20\d\d-\d\d-\d\d [012]\d:[0-5]\d$/.test(stamp)) fail('请检查北京时间的年月日与小时分钟。')
  const iso=stamp.replace(' ','T')+':00+08:00'
  const millis=Date.parse(iso)
  if (!Number.isFinite(millis)||new Date(millis+28800000).toISOString().slice(0,16)!==iso.slice(0,16)) fail('北京时间无效。')
  if (lines.length<1||lines.length>200) fail('每份需要 1 至 200 条数据。')
  const titles=new Set(),positions=new Set()
  const rows=lines.map((line,i)=>{
   const bad=msg=>fail('第 '+(i+2)+' 行，'+msg)
   const cells=line.split('\t')
   if (cells.length<2||cells.length>3) bad('按名次、标题、可选热度分列。')
   const [position,label,heat='']=cells
   if (!/^[1-9]\d{0,3}$/.test(position)||positions.has(position)) bad('名次须为不重复的 1 至 9999 的整数。')
   const title=label.trim().normalize('NFC')
   if (!title||title.length>180||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ufffd]/u.test(title)) bad('标题为空、过长或含特殊控制符。')
   if (titles.has(title)) bad('同一标题重复出现，无法唯一对应。')
   if (heat && !/^\d{1,16}(?:\.\d{1,4})?[万亿]?$/.test(heat)) bad('热度留空或照录数字，可带万、亿。')
   positions.add(position);titles.add(title)
   return {rank:Number(position),title,heat:heat||null}
  })
  return {kind,asof:iso,rows:rows.sort((a,b)=>a.rank-b.rank)}
 }
 function compare(earlier,later,key) {
  let a,b
  try {a=parse(earlier,key)} catch(e){fail('前一份 · '+e.message)}
  try {b=parse(later,key)} catch(e){fail('后一份 · '+e.message)}
  if (a.kind!==b.kind) fail('手录数据和合成样例不能混用。')
  if (a.asof>=b.asof) fail('后一份的采样时间须晚于前一份。')
  const old=new Map(a.rows.map(x=>[x.title,x]))
  const rows=b.rows.map(row=>{
   const prior=old.get(row.title)||null
   old.delete(row.title)
   const delta=prior?prior.rank-row.rank:null
   return {title:row.title,before:prior?.rank??null,after:row.rank,delta,
    status:!prior?'新见':delta>0?'上升':delta<0?'下降':'持平',
    heatBefore:prior?.heat??null,heatAfter:row.heat}
  })
  for(const r of old.values())rows.push({title:r.title,before:r.rank,after:null,delta:null,status:'本次未见',heatBefore:r.heat,heatAfter:null})
  return {source:sources[key].name,sourceEntry:sources[key].url,kind:a.kind,previous:a.asof,asof:b.asof,
    scope:'仅比较同平台两份本地样本中的同名标题，未核验来源。名次变化为前减后。热度为原样录入，无法据此推算搜索量。',
    previousSize:a.rows.length,currentSize:b.rows.length,rows}
 }
 function demo(key){
  const head=sources[key].name+'\t合成\t2026-01-01 '
  return [head+'09:00\n1\t云端邮局\t31万\n2\t海风花店\t28万\n3\t星星收集站\n4\t山顶的猫',
   head+'10:00\n1\t海风花店\t35万\n2\t云端邮局\t33万\n3\t星星收集站\n4\t雨后的樱树']
 }
 return {sources,parse,compare,demo}
})()
if(typeof module!=='undefined')module.exports=RankCompare
