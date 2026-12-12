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
 let scene='watch',phase=1,doc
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
 function draw(){
  body.replaceChildren()
  $('watch').hidden=scene!=='watch';$('rank').hidden=scene==='watch'
  for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(scene===b.dataset.scene))
  for(const [i,b] of [...$('clock').children].entries())b.setAttribute('aria-pressed',String(i===phase))
  if(scene==='watch')combined()
  else ranks()
 }
 for(const b of document.querySelectorAll('nav button'))b.onclick=()=>{
  scene=b.dataset.scene;$('movement').value='';draw()
 }
 for(const [i,b] of [...$('clock').children].entries())b.onclick=()=>{phase=i;draw()}
 $('change').checked=false
 $('change').onchange=$('movement').onchange=draw
 $('save').onclick=()=>{
  const href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}))
  const link=document.createElement('a')
  link.download=scene+'-synthetic.json';link.href=href;link.click()
  setTimeout(()=>URL.revokeObjectURL(href),3000)
 }
 $('print').onclick=()=>window.print()
 draw()
})()
