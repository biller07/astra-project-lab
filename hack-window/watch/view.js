'use strict'
;(()=>{
 const $=id=>document.getElementById(id)
 const put=(root,tag,text)=>{
  const node=document.createElement(tag)
  node.textContent=text
  root.append(node)
  return node
 }
 const app=WatchLesson,body=$('report')
 const saveLabel=$('save').textContent,printLabel=$('print').textContent
 const linkedScene=()=>['#stars','#trend','#bids','#recovery','#pins'].includes(location.hash)?location.hash.slice(1):'watch'
 let scene=linkedScene(),phase=1,order='source',doc
 let attempt=2
 let pinStep=0
 const saved=new Map()
 let opened=null
 const boxes=app.choices.map((name,i)=>{
  const label=put($('rules'),'label',''),box=put(label,'input','')
  box.type='checkbox';box.checked=i<3;box.autocomplete='off'
  label.append(name);box.onchange=draw
  return box
 })
 function item(list,label,meta,status,reasons=[]){
  const li=put(list,'li',''),left=put(li,'div','')
  put(left,'b',label)
  put(left,'small',meta)
  if(reasons.length)put(left,'small','命中 '+reasons.length+' 组　'+reasons.join('　/　'))
  put(li,'span',status)
 }
 const clock=stamp=>stamp.slice(11,16)
 const signed=n=>n>0?'+'+n:String(n)
 function combined(){
  const choice=boxes.flatMap((box,i)=>box.checked?[i]:[])
  doc=app.combine(phase,choice,$('change').checked)
  $('explain').textContent=[
   '第一份快照没有对照。即使看见了条目，也无法知道它刚刚出现还是已经存在。',
   '两个来源都更新了。找找洛阳的巡展公告，它同时符合「洛阳」和「巡展」。',
   '11:00 只尝试更新公告。请求失败，保留 10:00 的公告与 09:00 的对照。GitHub 没有再次采样。'
  ][phase]
  $('total').textContent=choice.length?doc.hits+' 次命中，合计 '+doc.unique+' 条':'先选择一组条件'
  $('meaning').textContent=choice.length?
   '合成示例 · '+(doc.onlyChanges?'只看变化':'本次样本')+' · '+doc.selected.join('、')+'。按来源和链接去重。':
   '勾选示例条件后，这里会显示符合条件的条目。'
  for(const g of doc.groups){
   const tender=g.source==='bids'
   const section=put(body,'section','')
   put(section,'h3',(tender?'招标公告':'GitHub · 三维建模')+'　'+g.unique+' / '+g.sampleSize+' 条')
   if(g.state==='cached')put(section,'strong','11:00 刷新失败，沿用缓存。')
   put(section,'p',g.previous?'本次 '+clock(g.asof)+' · 对照 '+clock(g.previous)+' · 其中变化 '+g.changes+' 条':'首次 '+clock(g.asof)+' · 变化未知')
   if(!g.unique)put(section,'p',!g.previous&&doc.onlyChanges?'等待第二份成功样本。':'这组条件下没有匹配结果。')
   const list=put(section,'ol','')
   for(const row of doc.rows.filter(x=>x.source===g.source)){
    const status=({baseline:'首次采样',changed:'标题更新',new:'新见',same:'未变'})[row.status]
    const history=row.priorStars===undefined?'':row.priorStars+' → '
    const meta=tender?row.area+(row.priorTitle?' · 原题「'+row.priorTitle+'」':''):
     row.language+' · '+history+row.stars+' ★'
    item(list,row.label,meta,row.starDelta?signed(row.starDelta)+' ★':status,row.reasons)
   }
  }
  if(doc.absent.length){
   put(body,'h3','仅上次可见 · 不计入总数')
   put(body,'p','离开样本不能证明公告撤回或仓库删除。')
   const list=put(body,'ol','')
   for(const row of doc.absent)item(list,row.label,'上次采样 '+clock(row.observedAt),'本次未见')
  }
  $('save').disabled=$('print').disabled=!choice.length
 }
 function bar(root,value,absolute){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 240 18');svg.setAttribute('aria-hidden','true')
  const rect=(x,y,w,h,color)=>{
   const r=document.createElementNS(svg.namespaceURI,'rect')
   for(const [key,v] of Object.entries({x,y,width:w,height:h,rx:1,fill:color}))r.setAttribute(key,String(v))
   svg.append(r)
  }
  const origin=absolute?1:120
  rect(1,8,238,2,'#c7d5c9')
  if(value!==null){
   const length=Math.abs(value)*(absolute?2.38:11.9)
   if(value!==0)rect(value<0?origin-length:origin,4,length,10,value<0?'#b34e25':'#196554')
   else rect(origin-3,6,6,6,'#173c36')
   rect(origin-1,0,2,18,'#173c36')
  }
  root.append(svg)
 }
 function stars(){
  const phase=Number($('starTime').value),direction=$('starDirection').value
  $('threshold').hidden=!['up','down','moved'].includes(direction)
  doc=app.stars(phase,order,direction,Number($('starMin').value))
  const {up,down,zero,unpaired,cached}=doc.summary
  const absolute=order==='source'
  for(const b of $('sort').children)b.setAttribute('aria-pressed',String(order===b.dataset.order))
  const scope=$('starDirection').selectedOptions[0].textContent+($('threshold').hidden?'':'至少 '+doc.filter.minimum+' 颗')
  const sort=absolute?'累计 Star 从多到少':order==='desc'?'增量从大到小':'增量从小到大'
  $('total').textContent=sort+' · '+doc.rows.length+' / '+doc.sampleSize+' 个仓库'
  $('meaning').textContent='合成示例 · '+scope+'。'+(cached?'11:00 刷新失败，沿用缓存。':'')+
   (phase===0?'09:00 首份样本，暂无对照。':'09:00 → 10:00，全部样本中上升 '+up+'，下降 '+down+'，持平 '+zero+'，无对照 '+unpaired+'。')
  put(body,'p',absolute?'横条按累计 Star 绘制，范围为 0 到 100。':'中线代表 0，左右分别表示下降和上升，范围为 −10 到 +10。持平用点表示，无对照保留空线。相同增量沿用原顺序。')
  if(!doc.rows.length)put(body,'strong',phase===0?'等第二次成功采样后才能计算增量。':'本次没有符合条件的仓库。')
  const list=put(body,'ol','');list.className='chart'
  for(const r of doc.rows){
   const li=put(list,'li',''),info=put(li,'div','')
   put(info,'b',r.label)
   put(info,'small',r.language+' · '+(r.priorStars===null?'':r.priorStars+' → ')+r.stars+' ★')
   const status=r.delta===null?'无对照':r.delta===0?'持平':signed(r.delta)+' ★'
   bar(li,absolute?r.stars:r.delta,absolute)
   put(li,'span',absolute?r.stars+' ★':status)
  }
  if(phase>0&&direction==='all')put(body,'p','vase 累计 88 颗，较上次少 2 颗。wave 从 12 颗增至 21 颗，本次增加 9 颗。paper 首次进入样本，72 颗是累计值。')
  $('save').disabled=$('print').disabled=!doc.rows.length
 }
 function ranks(){
  const all=app.ranking(scene),movement=$('movement').value
  const rows=all.rows.filter(x=>!movement||x.status===movement)
  doc={...all,rows,movement,format:'hack-window-rank/1'}
  $('total').textContent=all.source+' · '+(movement||'全部')+' '+rows.length+' 个标题'
  $('meaning').textContent='合成示例 · 09:00 和 10:00 各 4 条。相同标题配对，名次变化按前一次减后一次计算。'
  const list=put(body,'ol','')
  const pos=n=>n?'第 '+n+' 名':'未见'
  for(const row of rows){
   let meta=pos(row.before)+' → '+pos(row.after)
   if(row.heatBefore||row.heatAfter)meta+=' · 热度 '+(row.heatBefore||'—')+' → '+(row.heatAfter||'—')
   item(list,row.title,meta,row.status+(row.delta?' '+Math.abs(row.delta)+' 位':''))
  }
  $('save').disabled=$('print').disabled=!rows.length
 }
 function trend(){
  const limit=Number($('coverage').value),status=$('presence').value
  doc=app.trend($('platform').value,limit,status)
  $('total').textContent=doc.source+' · '+(status||'全部')+' '+doc.rows.length+' / '+doc.titleCount+' 个标题'
  $('meaning').textContent='合成示例 · '+doc.samples.map(s=>clock(s.asof)+' 共 '+s.size+' 条').join('　')
  const leader=doc.source==='抖音'?'海风花店':'怎样给纸船配重'
  put(body,'strong','整榜对照 · '+(limit===3?'「'+leader+'」从第三升到第一，连续四次出现。':'「'+leader+'」仍排第一。第三份少采一条，它就从连续出现变成了重新出现，最近升降也无法计算。'))
  put(body,'p','按采样先后排列，间隔不同。未见只说明样本没有收录，不能推断下榜。只在最后两次都有记录时计算名次变化。')
  const list=put(body,'ol','');list.className='series'
  for(const row of doc.rows){
   const li=put(list,'li',''),label=put(li,'div','')
   put(label,'b',row.title)
   const pair=(row.pairStatus??'均未见')+(row.delta?' '+Math.abs(row.delta)+' 位':'')
   put(label,'small','最近两次 · '+pair)
   put(label,'span','四次合看 · '+row.status)
   const grid=put(li,'div','');grid.className='samples'
   row.history.forEach((event,i)=>{
    const cell=put(grid,'div','')
    if(!event)cell.className='gap'
    put(cell,'small',clock(doc.samples[i].asof))
    put(cell,'b',event?'第 '+event.rank+' 名':'未见')
   })
  }
  $('save').disabled=$('print').disabled=!doc.rows.length
 }
 function bids(){
  doc=app.bids($('city').value,$('exactArea').value,$('subject').value,$('exclude').checked,$('outcome').value)
  const {stages:s,query:q}=doc
  $('total').textContent='入选 '+s.accepted+' / '+s.total+' 条 · 未入选 '+(s.total-s.accepted)+' 条'
  $('meaning').textContent='合成示例 · '+(q.place?'地名含「'+q.place+'」':'不限地名')+' · '+(q.dimension?'来源地区等于「'+q.dimension+'」':'全国样本')+
    ' · 标题含「'+$('subject').selectedOptions[0].textContent+'」 · '+(q.terms.none?'排除物业和保洁':'不设排除词')
  const stages=put(body,'div','');stages.className='steps'
  for(const [name,n] of [['原始样本',s.total],['地区符合',s.area],['再看主题',s.topic],['最终入选',s.accepted]]){
   const card=put(stages,'div','');put(card,'small',name);put(card,'b',n+' 条')
  }
  put(body,'p','来源地区按原值匹配，「洛阳」不会自动归入「河南」。标题里提到地名也不能确定实施地点。实际项目要查原文。')
  put(body,'h3',$('outcome').selectedOptions[0].textContent+' · '+doc.rows.length+' 条')
  if(!doc.rows.length)put(body,'p','当前查看范围没有记录。切换到「全部及理由」核对每一项条件。')
  const list=put(body,'ol','');list.className='tenders'
  for(const r of doc.rows){
   const li=put(list,'li',''),info=put(li,'div','')
   put(info,'b',r.label)
   const why=['来源地区 · '+r.area]
   if(r.placeFields.length)why.push('「'+q.place+'」在'+r.placeFields.join('和')+'中')
   if(r.matchedTerms.length)why.push('标题含「'+r.matchedTerms.join('、')+'」')
   put(info,'small',why.join('　'))
   if(r.failures.length)put(info,'small',r.failures.join(' · ')).className='reason'
   put(li,'span',r.accepted?'入选':'未入选').className=r.accepted?'selected':''
  }
  $('save').disabled=$('print').disabled=false
 }
 function recovery(){
  const failure=$('fault').value,word=$('lookup').value
  doc=app.recovery(attempt,failure,word)
  const when=s=>s?(s.slice(8,10)==='02'?'次日 ':'')+clock(s):'暂无'
  $('resumeAt').textContent=when(app.recovery(3,failure,word).observedAt)
  for(const [i,button] of [...$('attempts').children].entries())button.setAttribute('aria-pressed',String(i===attempt))
  const scope=word?'「'+word+'」':'全部公告'
  const title={
   unavailable:'未取得样本，命中数未知',
   baseline:'首次成功，命中 '+doc.hits+' 条',
   cached:'仍是 10:00 的结果，命中 '+doc.hits+' 条',
   compared:'恢复后命中 '+doc.hits+' 条，其中 '+doc.changes+' 条有变化'
  }
  $('total').textContent=scope+' · '+title[doc.state]
  const reason=attempt===0?'连接中断':$('fault').selectedOptions[0].textContent
  const notes={
   unavailable:'首次连接中断，无法判断有没有相关公告。稍后才能重试。',
   baseline:'成功读取三条公告。这次能数出命中条数，但还没有上一次成功样本可作比较。',
   cached:reason+'。保留旧结果，11:00 是否有新公告仍然未知。',
   compared:'本次对照 10:00 的成功样本。11:00 的请求没有取得公告，不能用来计算增量。'
  }
  $('meaning').textContent='合成示例 · '+notes[doc.state]
  const panel=put(body,'div','');panel.className='sampleTimes'
  for(const [name,v] of [['本次尝试',doc.attemptedAt],['样本来自',doc.observedAt],
    doc.retryAt?['最早可重试',doc.retryAt]:['对照样本',doc.comparedWith]]){
   const cell=put(panel,'div','')
   put(cell,'small',name);put(cell,'b',when(v))
  }
  if(doc.retryAt)put(body,'p','从失败时刻起等待至少 '+(doc.waitMinutes===30?'30 分钟':doc.waitMinutes/60+' 小时')+'。本页只模拟经过的时间，不会自动请求。')
  if(doc.hits===0)put(body,'p','这份样本中没有命中关键词的公告。只看了三条，不能推断其他公告也没有。')
  const list=put(body,'ol','')
  for(const r of doc.rows){
   const old=r.status==='changed'?' · 原题「'+r.previousTitle+'」':''
   item(list,r.label,r.area+' · '+when(r.observedAt)+old,
    doc.cached?'沿用缓存':({baseline:'首次采样',same:'未变',new:'新见',changed:'标题更新'})[r.status])
  }
  for(const old of doc.missing)put(body,'p','仅上次命中 · '+old.label+'。未出现在本次样本，尚不能判定已撤回。')
  $('save').disabled=$('print').disabled=false
 }
 function clearExcerpt(restore=false){
  const trigger=opened?.button
  opened=null
  $('excerptText').value=''
  $('excerptSave').disabled=true
  $('excerpt').hidden=true
  if(trigger){
   trigger.setAttribute('aria-expanded','false')
   if(restore)trigger.focus()
  }
 }
 function showExcerpt(button,url){
  if(scene!=='pins'||$(button.id)!==button)return
  if(opened?.button===button)return clearExcerpt(true)
  clearExcerpt()
  $('excerptText').value=app.pinExcerpt(pinStep,[...saved],url)
  opened={button,url}
  button.setAttribute('aria-expanded','true')
  $('excerpt').hidden=false
  $('excerptSave').disabled=false
  $('excerptText').focus()
 }
 function pins(){
  doc=app.pins(pinStep,[...saved])
  const time=clock(doc.attemptedAt),sample=clock(doc.observedAt)
  const picked=new Map(doc.rows.map(r=>[r.url,r]))
  // Keep the printed rows in the same order as the JSON, even when a link leaves this page.
  const options=doc.rows.map(r=>({url:r.url,area:r.area,label:r.lastSeenTitle}))
  for(const r of app.pinOptions(pinStep))if(!picked.has(r.url))options.push(r)
  for(const [i,b] of [...$('pinTimes').children].entries())b.setAttribute('aria-pressed',String(i===pinStep))
  $('total').textContent='公告收藏 · '+picked.size+' 条'
  $('meaning').textContent='合成示例 · '+doc.attemptedAt.slice(0,10)+' · '+(doc.cached?
   time+' 刷新失败，沿用 '+sample+' 缓存。无法确认当前是否仍在本页。':
   sample+' 采样成功，本页 '+doc.sampleSize+' 条。')+' 本页未见不能判定撤回。'
  const list=put(body,'ol','');list.className='pinList'
  for(const entry of options){
   const pin=picked.get(entry.url),id=entry.url.split('/').at(-1)
   const row=put(list,'li',''),info=put(row,'div','')
   row.className=pin?'saved':'available'
   put(info,'b',entry.area+' · '+entry.label)
   put(info,'small',entry.url).className='pinUrl'
   if(pin){
    const from=pin.pinnedAt===pin.pinnedFrom?'':'（取自 '+clock(pin.pinnedFrom)+' 缓存）'
    put(info,'small',clock(pin.pinnedAt)+' 收藏时原题'+from+'「'+pin.originalTitle+'」')
    put(info,'strong',pin.status+' · 最近见到 '+clock(pin.lastSeenAt))
   }
   const tools=put(row,'div','');tools.className='pinTools'
   const toggle=put(tools,'button',pin?'取消收藏':'收藏')
   toggle.id='pin'+id
   toggle.setAttribute('aria-label',toggle.textContent+' · '+entry.area+' · 链接 '+id)
   toggle.setAttribute('aria-pressed',String(!!pin))
   toggle.onclick=()=>{
    if(pin)saved.delete(entry.url)
    else saved.set(entry.url,pinStep)
    draw()
    const target=$(toggle.id)||$('pinTimes').children[pinStep]
    target.focus()
   }
   if(pin){
    const button=put(tools,'button','单条摘录')
    button.id='excerpt'+id
    button.setAttribute('aria-label','单条摘录 · '+entry.area+' · 链接 '+id)
    button.setAttribute('aria-expanded','false')
    button.setAttribute('aria-controls','excerpt')
    button.onclick=()=>showExcerpt(button,entry.url)
   }
  }
  const hint=put(body,'p',saved.size>picked.size?'回看时只统计当时已有的收藏。此时重新收藏会提前收藏起点。':
   '按原链接分别收藏。单条摘录只含所选公告，JSON 和打印包含此时的全部收藏。')
  hint.className='pinTip'
  $('save').disabled=$('print').disabled=!picked.size
 }
 function draw(){
  clearExcerpt()
  body.replaceChildren()
  $('save').textContent=scene==='pins'?'导出整组收藏 JSON ↓':saveLabel
  $('print').textContent=scene==='pins'?'打印整组收藏':printLabel
  $('pins').hidden=$('pinReset').hidden=scene!=='pins'
  $('recovery').hidden=scene!=='recovery'
  $('watch').hidden=scene!=='watch';$('rank').hidden=!['douyin','zhihu'].includes(scene)
  $('bids').hidden=scene!=='bids'
  $('stars').hidden=scene!=='stars';$('trend').hidden=scene!=='trend'
  for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(scene===b.dataset.scene))
  for(const [i,b] of [...$('clock').children].entries())b.setAttribute('aria-pressed',String(i===phase))
  if(scene==='watch')combined()
  else if(scene==='pins')pins()
  else if(scene==='recovery')recovery()
  else if(scene==='bids')bids()
  else if(scene==='stars')stars()
  else if(scene==='trend')trend()
  else ranks()
 }
 function chooseScene(next){scene=next;$('movement').value='';draw()}
 for(const b of document.querySelectorAll('nav button'))b.onclick=()=>chooseScene(b.dataset.scene)
 window.onhashchange=()=>chooseScene(linkedScene())
 for(const [i,b] of [...$('clock').children].entries())b.onclick=()=>{phase=i;draw()}
 for(const [i,b] of [...$('pinTimes').children].entries())b.onclick=()=>{pinStep=i;draw()}
 $('pinReset').onclick=()=>{saved.clear();pinStep=0;draw();$('pinTimes').children[0].focus()}
 for(const [i,b] of [...$('attempts').children].entries())b.onclick=()=>{attempt=i;draw()}
 $('fault').onchange=$('lookup').onchange=draw
 for(const b of $('sort').children)b.onclick=()=>{order=b.dataset.order;draw()}
 $('startOver').onclick=()=>{
  for(const id of ['city','exactArea','subject','outcome'])$(id).selectedIndex=0
  $('exclude').checked=true;draw()
 }
 for(const id of ['city','exactArea','subject','outcome','exclude','starTime','starDirection','starMin','platform','coverage','presence'])$(id).onchange=draw
 $('change').checked=false
 $('change').onchange=$('movement').onchange=draw
 function download(content,type,name){
  const href=URL.createObjectURL(new Blob([content],{type}))
  const link=document.createElement('a')
  link.download=name;link.href=href;link.click()
  setTimeout(()=>URL.revokeObjectURL(href),3000)
 }
 $('save').onclick=()=>download(JSON.stringify(doc,null,2),'application/json',scene+'-synthetic.json')
 $('excerptSelect').onclick=()=>{
  if(!opened)return
  $('excerptText').focus()
  $('excerptText').select()
 }
 $('excerptSave').onclick=()=>{
  if(!opened||scene!=='pins')return
  const text=app.pinExcerpt(pinStep,[...saved],opened.url)
  if(text!==$('excerptText').value)return clearExcerpt(true)
  download(text,'text/plain;charset=utf-8','pin-'+opened.url.split('/').at(-1)+'-synthetic.txt')
 }
 $('excerptClose').onclick=()=>clearExcerpt(true)
 $('excerpt').onkeydown=event=>{
  if(event.key==='Escape'&&opened){event.preventDefault();clearExcerpt(true)}
 }
 $('print').onclick=()=>window.print()
 draw()
})()
