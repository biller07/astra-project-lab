'use strict'
const $ = id => document.getElementById(id)
const shapes = {
  book:'M3 5q4-3 9 0 5-3 9 0v15q-4-3-9 0-5-3-9 0zM12 5v15',
  code:'M8 7 3 12l5 5m8-10 5 5-5 5M14 4l-4 16',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  down:'m6 9 6 6 6-6', map:'m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',
  wall:'M3 4h18v16H3zM3 9h18M3 15h18M12 4v5M7 9v6M17 9v6M12 15v5',
  sand:'m3 12 9-9 9 9-9 9zM9 12l3-3 3 3-3 3z',
  erase:'m3 14 10-11 8 7-10 11H9zM8 9l8 7M9 21h12',
  flag:'M5 21V4c5-4 8 3 15 0v10c-7 3-10-4-15 0',
  start:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  undo:'M3 10h12a5 5 0 0 1 0 10h-3M9 4l-6 6 6 6',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  shuffle:'M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2q2 0 4-3M15 8q2-2 4-2h2m-3-3 3 3-3 3',
  pointer:'m4 3 6 17 3-7 7-3zM14 14l6 6',
  prev:'M6 6v12M18 6l-8 6 8 6z',step:'M18 6v12M6 6l8 6-8 6z',
  rewind:'M4 6v12M13 6l-7 6 7 6zm8 0-7 6 7 6z',
  play:'M7 4v16l13-8z',pause:'M6 5h3v14H6zm9 0h3v14h-3z',
  light:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4',
  close:'M6 6l12 12M6 18 18 6',copy:'M8 8h13v13H8zM15 5V3H3v12h2',
  swap:'M3 8h17l-4-4m5 12H4l4 4',
  bfs:'M5 12a7 7 0 1 0 14 0 7 7 0 0 0-14 0M2 8V5h3m14 0h3v3M5 19H2v-3m20 0v3h-3M10 12a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  dijkstra:'M5 6h10m3 3v6M7 8l9 8M5 9v6M8 18h7M2 3h6v6H2zm13 0h6v6h-6zm0 12h6v6h-6zM2 15h6v6H2z',
  astar:'m12 2 2.6 6.8 7.4.5-5.7 4.7 1.9 7.2-6.2-4-6.2 4L7.7 14 2 9.3l7.4-.5z'
}
function icon(name) {
  const fill = ['play','pause'].includes(name) ? 'currentColor':'none'
  return '<svg viewBox="0 0 24 24" aria-hidden="true" stroke-width="1.8" stroke="currentColor" fill="'+fill+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+shapes[name]+'"/></svg>'
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
const definitions = [
  ['bfs','BFS','广度优先搜索','#2c64d8','#cfe1ff','#e9f1ff'],
  ['dijkstra','Dijkstra','按累计代价搜索','#008363','#bfecde','#e2f6ef'],
  ['astar','A*','曼哈顿距离启发式','#8054d4','#e2d5fc','#f1eaff']
]
const boards = definitions.map(([id,name,subtitle,tone,tint,light])=>{
  const article = $('card').content.firstElementChild.cloneNode(true)
  const get = selector=>article.querySelector(selector)
  article.id = id
  article.style.setProperty('--tone',tone)
  article.style.setProperty('--light',light)
  get('h2').textContent=name
  get('p').textContent=subtitle
  get('.symbol').innerHTML=icon(id)
  const canvas = get('canvas')
  $('cards').append(article)
  return {id,name,tone,tint,get,canvas,ctx:canvas.getContext('2d'),cursor:null}
})
let experiment={grid:RouteEngine.generate(),preset:'detour',seed:42,weighted:true}
let round=0, limit=0, playing=false, tickHandle, last, carry=0, tool='wall'
let timer, drag=null
const snapshots=[]
let currentSample=null
// RR1 stores the full map, including first draws that the ordinary random preset skips.
function matchSample(value) {
  if (value.preset!=='random') return null
  const row=RouteCohort.find(r=>r.seed===value.seed)
  return row && RouteExperiment.encode({...value,weighted:true})===row.code ? row : null
}
function sampleUI() {
  $('sampleBar').hidden=!currentSample
  const resetName=currentSample?'恢复固定样本':'恢复当前预设'
  $('reset').setAttribute('aria-label',resetName)
  $('reset').title=resetName
  if (!currentSample) return
  const {id,group,seed}=currentSample
  const subset=RouteCohort.filter(r=>r.group===group)
  const i=subset.indexOf(currentSample)
  $('sampleId').textContent=(group==='raw'?'首次抽图 ':'隔断对照 ')+id
  $('sampleSource').textContent='种子 '+seed
  $('altered').hidden=!!matchSample(experiment)
  $('priorSample').disabled=i===0
  $('nextSample').disabled=i===subset.length-1
  $('priorSample').onclick=()=>navigateSample(subset[i-1])
  $('nextSample').onclick=()=>navigateSample(subset[i+1])
  const mode=experiment.weighted?'weighted':'uniform'
  $('backStudy').href='study.html#group='+group+'&mode='+mode+'&find='+id
}
function sampleHash(row,weighted) {
  return '#sample='+row.id+'&mode='+(weighted?'weighted':'uniform')
}
function navigateSample(row) {
  if (row) location.hash=sampleHash(row,experiment.weighted)
}
function replaceHash() {
  const target=currentSample?sampleHash(currentSample,experiment.weighted):''
  if (location.hash!==target) history.replaceState(null,'',location.pathname+location.search+target)
}
function openHash() {
  const params=new URLSearchParams(location.hash.slice(1))
  const row=RouteCohort.find(r=>r.id===params.get('sample'))
  if (!row) {
    if (params.has('sample')) notify('没有该样本，已显示默认地图')
    generate('detour',42)
    return
  }
  snapshots.length=0
  currentSample=row
  experiment=RouteExperiment.decode(row.code)
  experiment.weighted=params.get('mode')!=='uniform'
  update()
}
window.addEventListener('hashchange',openHash)
function notify(text) {
  clearTimeout(timer)
  $('status').textContent=text
  $('status').hidden=false
  timer=setTimeout(()=>$('status').hidden=true,2500)
}
function save() {
  snapshots.push(structuredClone(experiment.grid))
  if (snapshots.length>30) snapshots.shift()
}
function update() {
  pause()
  const {grid,preset,seed,weighted}=experiment
  sampleUI()
  $('map').value=currentSample?'frozen':preset
  $('seed').value=seed
  document.querySelector('.seed-box').hidden=!!currentSample||!['maze','random'].includes(preset)
  $('uniform').setAttribute('aria-pressed',String(!weighted))
  $('weighted').setAttribute('aria-pressed',String(weighted))
  $('sandText').textContent='沙地 '+(weighted?5:1)
  $('compare').innerHTML=icon('swap')+(weighted?'切换到等权':'切换到加权')
  $('undo').disabled=!snapshots.length
  const searchGrid=weighted?grid:{...grid,cells:grid.cells.map(n=>n?1:0)}
  for (const board of boards) {
    const result=RouteEngine.solve(searchGrid,board.id)
    Object.assign(board,result)
    board.order=Array(grid.cells.length).fill(Infinity)
    result.visited.forEach((id,i)=>board.order[id]=i+1)
  }
  limit=Math.max(...boards.map(b=>b.visited.length))
  $('progress').max=limit
  seek(limit)
}

// All boards share the same coordinate system. One cell occupies 40 bitmap pixels.
const cell=40
const xOf=id=>(id%23+.5)*cell
const yOf=id=>(Math.floor(id/23)+.5)*cell
function draw(board) {
  const {ctx,tone,tint,order,path,visited,cursor}=board
  const {grid}=experiment
  const done=round>=visited.length
  function square(id,r,fill,corner=6) {
    ctx.beginPath()
    ctx.roundRect(xOf(id)-r,yOf(id)-r,r*2,r*2,corner)
    ctx.fillStyle=fill
    ctx.fill()
  }
  function dot(id,r,fill) {
    ctx.beginPath()
    ctx.arc(xOf(id),yOf(id),r,0,Math.PI*2)
    ctx.fillStyle=fill
    ctx.fill()
  }
  ctx.clearRect(0,0,920,600)
  grid.cells.forEach((n,id)=>{
    const seen=order[id]<=round
    const fill=n===0?'#3e4a53':n===5?'#ffe1a4':seen?tint:'#edf1f2'
    square(id,18,fill)
    if (n===5) {
      const x=xOf(id),y=yOf(id)
      ctx.beginPath()
      ctx.moveTo(x,y-7);ctx.lineTo(x+7,y);ctx.lineTo(x,y+7);ctx.lineTo(x-7,y)
      ctx.closePath()
      ctx.fillStyle='#af7124'
      ctx.fill()
      if (seen) {
        ctx.strokeStyle=tone
        ctx.lineWidth=3.5
        ctx.beginPath()
        ctx.roundRect(x-16,y-16,32,32,5)
        ctx.stroke()
      }
    }
  })
  if (done && path.length) {
    ctx.beginPath()
    path.forEach((id,i)=> i?ctx.lineTo(xOf(id),yOf(id)):ctx.moveTo(xOf(id),yOf(id)))
    ctx.lineWidth=20
    ctx.lineJoin='round'
    ctx.strokeStyle='rgba(255,255,255,.88)'
    ctx.stroke()
    ctx.lineWidth=13
    ctx.strokeStyle=tone
    ctx.stroke()
  } else if (round && !done) {
    dot(visited[round-1],14,'white')
    dot(visited[round-1],10,tone)
  }
  for (const [id,symbol] of [[grid.start,'S'],[grid.goal,'G']]) {
    square(id,20,'white',10)
    square(id,18,symbol==='S'?'#11694d':'#202b33',9)
    ctx.fillStyle='white'
    ctx.font='bold 26px system-ui,sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(symbol,xOf(id),yOf(id)+1)
  }
  if (cursor!==null) {
    ctx.strokeStyle='#111b23'
    ctx.lineWidth=4
    ctx.strokeRect(xOf(cursor)-17,yOf(cursor)-17,34,34)
  }
}
function render(board) {
  const {visited,cost,path,get}=board
  const seen=Math.min(round,visited.length)
  const done=seen===visited.length
  const expanded=seen-Number(done && path.length>0)
  const state=done?(path.length?'已到达':'不可达'):round?'搜索中':'待开始'
  get('.state').textContent=state
  get('.state').classList.toggle('blocked',done&&!path.length)
  get('.cost').textContent=done&&path.length?cost:'—'
  get('.steps').textContent=done&&path.length?path.length-1:'—'
  get('.nodes').textContent=seen
  get('.expanded').textContent=expanded
  const cursor=board.cursor
  const focus=cursor===null?'':'，第 '+(Math.floor(cursor/23)+1)+' 行，第 '+(cursor%23+1)+' 列'
  board.canvas.setAttribute('aria-label',board.name+' 网格，'+state+'，已访问 '+seen+' 个节点，扩展 '+expanded+' 个节点'+focus)
  draw(board)
}
function describe() {
  const [bfs,dijkstra,astar]=boards
  const missing=bfs.cost===null
  let title,description
  if (round<limit) {
    title=round?'第 '+round+' 轮，已有 '+boards.filter(b=>round>=b.visited.length).length+' 种算法完成搜索':'准备从 S 出发'
    description='每轮各访问一个新节点。BFS 按步数展开，Dijkstra 按已付代价展开，A* 还会估算剩余距离。'
  } else if (missing) {
    title='终点不可达'
    description='三种算法都已访问起点所在区域的全部 '+bfs.visited.length+' 个节点。试着擦除障碍，或者移动起终点。'
  } else {
    const steps=dijkstra.path.length-bfs.path.length
    const gap=bfs.cost-dijkstra.cost
    title=gap?(steps?'BFS 比 Dijkstra 少走 '+steps+' 步，却多花了 '+gap+' 点代价':'BFS 与 Dijkstra 步数相同，BFS 多花了 '+gap+' 点代价'):
      '三种算法都找到了代价为 '+bfs.cost+' 的路径'
    const difference=dijkstra.visited.length-astar.visited.length
    const visits=difference?'A* 比 Dijkstra '+(difference>0?'少':'多')+'访问 '+Math.abs(difference)+' 个节点。':'A* 与 Dijkstra 访问的节点数相同。'
    const prefix=gap?'Dijkstra 和 A* 的路径代价都是 '+astar.cost+'。':
      experiment.weighted?'在这张图上，最少步数的 BFS 路径也达到了最低代价。':'每步都花 1 点，路径代价等于步数。'
    description=prefix+visits
  }
  $('headline').textContent=title
  $('description').textContent=description
}
function seek(n) {
  round=Math.max(0,Math.min(limit,n))
  $('progress').value=round
  $('progress').style.setProperty('--done',round/limit*100+'%')
  $('round').innerHTML='<strong>'+round+'</strong> / '+limit+' 轮'
  $('prev').disabled=$('rewind').disabled=!round
  $('step').disabled=round===limit
  const action=playing?'暂停':round===limit?'重新播放':round?'继续播放':'开始播放'
  if ($('play').textContent!==action) $('play').innerHTML=icon(playing?'pause':'play')+action
  boards.forEach(render)
  describe()
}
function pause() {
  cancelAnimationFrame(tickHandle)
  playing=false
}
function tick(now) {
  carry+=Math.max(0,now-last)*0.04*Number($('speed').value)
  last=now
  if (carry>=1) {
    const delta=Math.floor(carry)
    carry-=delta
    if (round+delta>=limit) pause()
    seek(round+delta)
  }
  if (playing) tickHandle=requestAnimationFrame(tick)
}
$('play').onclick=()=>{
  if (playing) {pause();seek(round);return}
  playing=true
  seek(round===limit?0:round)
  last=performance.now()
  carry=0
  tickHandle=requestAnimationFrame(tick)
}
function jump(value) {pause();seek(value)}
$('prev').onclick=()=>jump(round-1)
$('step').onclick=()=>jump(round+1)
$('rewind').onclick=()=>jump(0)
$('progress').oninput=()=>jump(Number($('progress').value))
function priceMode(weighted) {
  experiment.weighted=weighted
  if (currentSample) replaceHash()
  update()
}
$('weighted').onclick=()=>priceMode(true)
$('uniform').onclick=()=>priceMode(false)
$('compare').onclick=()=>priceMode(!experiment.weighted)

function generate(preset,seed) {
  currentSample=null
  if (location.hash.includes('sample=')) replaceHash()
  snapshots.length=0
  experiment={preset,seed,grid:RouteEngine.generate(preset,seed),weighted:experiment.weighted}
  update()
}
$('map').onchange=e=>generate(e.target.value,experiment.seed)
$('seed').onchange=e=>{
  const seed=e.target.valueAsNumber
  if (!Number.isInteger(seed)||seed<0||seed>0xffffffff) {
    e.target.value=experiment.seed
    notify('种子须为 0 至 4294967295 之间的整数')
  } else if(seed!==experiment.seed) generate(experiment.preset,seed)
}
$('seed').onkeydown=e=>{if(e.key==='Enter') e.target.blur()}
$('nextSeed').onclick=()=>generate(experiment.preset,(experiment.seed+1)>>>0)
$('reset').onclick=()=>{
  save()
  experiment.grid=currentSample?RouteExperiment.decode(currentSample.code).grid:RouteEngine.generate(experiment.preset,experiment.seed)
  update()
}
$('undo').onclick=()=>{
  if (!snapshots.length) return
  experiment.grid=snapshots.pop()
  update()
}
const brushes=document.querySelectorAll('[data-tool]')
brushes.forEach(button=>button.onclick=()=>{
  tool=button.dataset.tool
  brushes.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
})
function at(canvas,event) {
  const r=canvas.getBoundingClientRect()
  const col=Math.floor((event.clientX-r.left)*23/r.width)
  const row=Math.floor((event.clientY-r.top)*15/r.height)
  return col<0||col>=23||row<0||row>=15?null:row*23+col
}
function paint(id,action,stroke) {
  const g=experiment.grid
  if (id===null||id===g.start||id===g.goal) return false
  const moving=['start','goal'].includes(action)
  const value={wall:0,sand:5,erase:1}[action]
  if (!moving&&g.cells[id]===value) return false
  if (!stroke.saved) {save();stroke.saved=true}
  if (moving) {g[action]=id;g.cells[id]=1}
  else g.cells[id]=value
  return true
}
function strokeTo(id) {
  if (id===null) {drag.previous=null;return}
  const previous=drag.previous??id
  const x=previous%23,y=Math.floor(previous/23)
  const dx=id%23-x,dy=Math.floor(id/23)-y
  const count=Math.max(1,Math.abs(dx),Math.abs(dy))
  const moving=['start','goal'].includes(drag.tool)
  let changed=false
  for (let i=moving?count:1;i<=count;i++) {
    const index=Math.round(y+dy*i/count)*23+Math.round(x+dx*i/count)
    if (paint(index,drag.tool,drag)) changed=true
  }
  drag.previous=id
  if (changed) update()
}
for (const board of boards) {
  const canvas=board.canvas
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if (drag||![0,2].includes(e.button)) return
    e.preventDefault()
    board.cursor=null
    canvas.setPointerCapture(e.pointerId)
    drag={tool:e.button===2?'erase':tool,id:e.pointerId,touch:e.pointerType==='touch'}
    if (!drag.touch) strokeTo(at(canvas,e))
  }
  canvas.onpointermove=e=>{if(drag?.id===e.pointerId&&!drag.touch) strokeTo(at(canvas,e))}
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if (drag?.id!==e.pointerId) return
    if (drag.touch&&e.type==='pointerup') strokeTo(at(canvas,e))
    drag=null
  }
  canvas.onfocus=()=>{board.cursor=experiment.grid.start;render(board)}
  canvas.onblur=()=>{board.cursor=null;render(board)}
  canvas.onkeydown=e=>{
    const i=board.cursor??experiment.grid.start
    const next={ArrowLeft:i%23?i-1:i,ArrowRight:i%23===22?i:i+1,ArrowUp:i>=23?i-23:i,ArrowDown:i<322?i+23:i}
    if (Object.hasOwn(next,e.key)) {
      board.cursor=next[e.key]
      render(board)
    } else if (e.key===' '||e.key==='Enter') {
      if (paint(i,tool,{})) update()
    } else return
    e.preventDefault()
  }
}
$('help').onclick=()=>{jump(round);$('explain').showModal()}
$('exportReplay').onclick=()=>{
  const file=new Blob([RouteReplay.stringify(experiment)],{type:'application/json;charset=utf-8'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file)
  link.download='route-replay.json'
  link.hidden=true
  document.body.append(link)
  try {
    link.click()
    notify('已生成等权与加权两组完整回放')
  } finally {
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),10000)
  }
}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
function message(text='',error=false) {
  $('message').className=error?'invalid':''
  $('message').textContent=text
}
$('code').onclick=()=>{
  jump(round)
  message()
  $('data').value=RouteExperiment.encode(experiment)
  $('transfer').showModal()
  $('data').select()
}
$('copy').onclick=async()=>{
  $('data').select()
  try {await navigator.clipboard.writeText($('data').value);message('已复制')}
  catch {message('已选中实验码，请使用系统复制快捷键。')}
}
$('load').onclick=()=>{
  try {
    const next=RouteExperiment.decode($('data').value.trim())
    snapshots.length=0
    experiment=next
    currentSample=matchSample(next)
    replaceHash()
    update()
    $('transfer').close()
    notify('实验已载入')
  } catch (e) {message(e.message,true)}
}
if (location.hash.includes('sample=')) openHash()
else update()
