'use strict'
const $=id=>document.getElementById(id)
const kinds=['bfs','dijkstra','astar']
const names={bfs:'BFS',dijkstra:'Dijkstra',astar:'A*'}
const labels={cost:'代价',expanded:'扩展',steps:'步数'}
const groups={raw:'主组全部',reachable:'主组可达',unreachable:'主组不可达',barrier:'隔断对照'}
const groupButtons=document.querySelectorAll('[data-group]')
const modeButtons=document.querySelectorAll('[data-mode]')
const el=(parent,tag,text,cls)=>{
  const n=document.createElement(tag)
  if(text!==null)n.textContent=text
  if(cls)n.className=cls
  parent.append(n)
  return n
}
let all,subsets,group,mode,filter=null
const format=v=>v===null?'—':Number(v.toFixed(2)).toString()
const readable=()=>mode==='weighted'?'加权':'等权'
function row(parent,columns,cls=''){
  const r=el(parent,'div',null,'lineup '+cls)
  columns.forEach(x=>el(r,'span',x))
  return r
}
function aggregate(summary) {
  const stat=$('stat').value
  const node=$('metrics')
  node.replaceChildren()
  row(node,['算法','代价 / 点','扩展 / 个','路径 / 步'],'heading')
  const alg=summary.algorithms
  const fields=Object.keys(labels)
  const maxima=fields.map(key=>Math.max(...kinds.map(kind=>alg[kind][key][stat]??0)))
  for(const kind of kinds) {
    const r=row(node,[names[kind]],kind)
    fields.forEach((key,j)=>{
      const v=alg[kind][key][stat]
      const cell=el(r,'span',format(v))
      if(v!==null) {
        const track=el(cell,'span',null,'track-bar')
        el(track,'span',null).style.width=100*v/maxima[j]+'%'
      }
    })
  }
  $('coverage').textContent=summary.reachable?
    '代价和步数取 '+summary.reachable+' 张可达图，扩展取本组全部 '+summary.total+' 张。':
    '全部不可达，代价和步数留空。扩展取本组全部 '+summary.total+' 张。'
}
function compared(summary) {
  const node=$('pairs'), key=$('metric').value
  node.replaceChildren()
  row(node,['算法配对','左侧少','相同','右侧少'],'heading')
  const hasPairs=summary.pairs[0][key].n>0
  for (const pair of summary.pairs) {
    const title=names[pair.left]+' / '+names[pair.right]
    const box=row(node,[title])
    for(const [outcome,word] of [['less','左侧少'],['equal','相同'],['greater','右侧少']]){
      const value=pair[key][outcome]
      const b=el(box,'button',hasPairs?value:'—')
      const desc=title+' · '+labels[key]+' · '+word
      b.setAttribute('aria-label',desc+' '+value+' 张')
      b.dataset.pair=[pair.left,pair.right,outcome].join('-')
      b.disabled=!value
      b.onclick=()=>{
        filter={...pair,outcome,key,desc}
        $('query').value=''
        list()
        $('samples').scrollIntoView({block:'nearest'})
      }
    }
  }
  $('instruction').textContent=hasPairs?'每行比较 '+summary.pairs[0][key].n+' 张地图。点击数量可筛选明细。':'本组没有可比较的路径代价，请切换到扩展节点。'
}
function mapImage(parent,code){
  const {grid}=RouteExperiment.decode(code)
  const view=el(parent,'canvas',null)
  view.width=92;view.height=60
  view.setAttribute('aria-hidden','true')
  const ctx=view.getContext('2d')
  grid.cells.forEach((v,i)=>{
    ctx.fillStyle=v===0?'#344c51':v===5?'#f1c674':'#e9f0f0'
    ctx.fillRect(i%23*4,Math.floor(i/23)*4,4,4)
  })
  for(const id of [grid.start,grid.goal]){
    ctx.fillStyle='#098250'
    ctx.fillRect(id%23*4-1,Math.floor(id/23)*4-1,6,6)
  }
}
function list(){
  const key=$('query').value.trim().toUpperCase()
  const rows=subsets[group].filter(r=>{
    if(key&&!r.id.includes(key)&&!String(r.seed).includes(key))return false
    if(!filter)return true
    const a=r[mode][filter.left][filter.key],b=r[mode][filter.right][filter.key]
    return a!==null&&b!==null&&(a<b?'less':a>b?'greater':'equal')===filter.outcome
  })
  const selected=filter?[filter.left,filter.right,filter.outcome].join('-'):''
  document.querySelectorAll('[data-pair]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pair===selected)))
  $('count').textContent=rows.length+' / '+subsets[group].length+' 张'
  $('active').parentNode.hidden=!(key||filter)
  $('active').textContent=[filter?.desc,key?'查找「'+key+'」':null].filter(Boolean).join(' · ')
  const root=$('list')
  root.replaceChildren()
  if(!rows.length) {el(root,'p','本组没有符合筛选条件的地图。','empty');return}
  const band=el(root,'div',null,'band')
  for(const name of ['地图 / 种子','状态',...Object.values(names),''])el(band,'span',name)
  for(const r of rows){
    const link=el(root,'a',null,'sample')
    link.href='index.html#sample='+r.id+'&mode='+mode
    link.dataset.id=r.id
    const map=el(link,'div',null,'thumb')
    mapImage(map,r.code)
    const label=el(map,'div',null)
    el(label,'b',r.id)
    el(label,'small',r.seed)
    el(link,'span',r.reachable?'可达':'不可达',r.reachable?'ok':'blocked')
    for (const kind of kinds){
      const cell=el(link,'div',null,'numbers '+kind)
      el(cell,'strong',names[kind])
      for(const field of Object.keys(labels)) {
        const value=r[mode][kind][field]??'—'
        const part=el(cell,'span',value)
        part.title=labels[field]
        part.setAttribute('aria-label',labels[field]+' '+value)
      }
    }
    el(link,'span','回放 →','view')
  }
}
function display(){
  const summary=RouteStudy.summarize(subsets[group],mode)
  groupButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===group)))
  modeButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)))
  aggregate(summary)
  compared(summary)
  const rule=group==='barrier'?'第 12 列人为封闭，单独统计，不计入主组。':group==='unreachable'?
    '只看首次抽图中自然断路的情况，保留搜索过的全部扩展。':group==='reachable'?
    '此处只统计可达子集，未计入失败地图。':'首次抽图不重抽。不可达时不计代价与步数，仍计扩展。'
  $('context').textContent=readable()+' · 沙地 '+(mode==='weighted'?5:1)+' 点。'+rule+' 终点只访问，不扩展。扩展数不代表耗时。'
  list()
}
function setGroup(next,price){
  group=next
  mode=price
  $('query').value=''
  filter=null
  if (!subsets[group].some(x=>x.reachable)) $('metric').value='expanded'
  display()
}
function start(){
  all=RouteStudy.measure()
  const raw=all.filter(row=>row.group==='raw')
  subsets={raw,reachable:raw.filter(r=>r.reachable),unreachable:raw.filter(r=>!r.reachable),barrier:all.filter(r=>r.group==='barrier')}
  groupButtons.forEach(b=>{
    b.querySelector('span').textContent=subsets[b.dataset.group].length
    b.onclick=()=>setGroup(b.dataset.group,mode)
  })
  modeButtons.forEach(b=>b.onclick=()=>setGroup(group,b.dataset.mode))
  $('query').oninput=list
  $('clear').onclick=()=>{filter=null;$('query').value='';list()}
  $('metric').onchange=()=>{filter=null;display()}
  $('stat').onchange=display
  const params=new URLSearchParams(location.hash.slice(1))
  group=Object.hasOwn(groups,params.get('group'))?params.get('group'):'raw'
  mode=params.get('mode')==='uniform'?'uniform':'weighted'
  $('query').value=(params.get('find')||'').slice(0,16)
  display()
  $('error').hidden=true
  $('results').hidden=false
}
function csv(rows){
  const lines=['id,group,seed,mode,algorithm,reachable,cost_points,expanded_nodes,steps,visited_nodes,rr1']
  for(const r of rows) for (const price of ['uniform','weighted']) {
    const code=price==='weighted'?r.code:RouteExperiment.encode({...RouteExperiment.decode(r.code),weighted:false})
    for(const kind of kinds){
      const m=r[price][kind]
      lines.push([r.id,r.group,r.seed,price,kind,r.reachable,m.cost,m.expanded,m.steps,m.visited,code].join(','))
    }
  }
  return lines.join('\r\n')+'\r\n'
}
$('rules').onclick=()=>$('help').showModal()
$('close').onclick=()=>$('help').close()
$('download').onclick=()=>{
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([csv(all)],{type:'text/csv;charset=utf-8'}))
  link.download='route-race-seed-study-v1.csv'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),15000)
}
try{start()}catch(error){
  $('download').disabled=true
  $('error').textContent='复算未完成，未展示部分结果。'+error.message
}
