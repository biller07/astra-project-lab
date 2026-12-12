'use strict'
const $ = id => document.getElementById(id)
const icons = {
  up:'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
  down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  activity:'M2 12h5l4-9 4 18 3-9h4',
  file:'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8m-8 4h5',
  close:'M6 6l12 12M6 18 18 6', check:'m4 12 5 5L20 6',
  play:'M7 4v16l13-8z', pause:'M6 5h3v14H6zm9 0h3v14h-3z'
}
function icon(name) {
  const fill = ['play','pause'].includes(name) ? 'currentColor' : 'none'
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+fill+'" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[name]+'"/></svg>'
}
document.querySelectorAll('i[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon))
const node = (tag, parent, value, cls) => {
  const el = document.createElement(tag)
  if (cls) el.className = cls
  if (value !== undefined) el.textContent = value
  parent.append(el)
  return el
}
let report, summary, tracks, position, playing = false, frame, last, timeout
const duration = 8000
function time(ms) { return Number(ms.toFixed(2)).toLocaleString('en-US', {maximumFractionDigits:2}) }
function notify(message) {
  $('notice').hidden = false
  $('notice').textContent = message
  clearTimeout(timeout)
  timeout = setTimeout(() => $('notice').hidden = true,3000)
}
let routeText = ''
function mode(route) {
  pause()
  RoutePlayer.pause()
  $('benchmark').hidden = route
  $('routePanel').hidden = !route
  $('routeDemo').hidden = route
  $('restore').textContent = route ? (report?.source==='custom'?'返回上次基准':'返回基准示例') : '恢复示例'
  document.querySelector('h1').textContent = route ? '路线回放' : '基准测试回放'
  document.querySelector('footer span').textContent = route ?
    '每轮每条尚未结束的轨迹访问一个新节点。播放速度仅供演示。' : '耗时差按变更后减变更前计算，失败项不参与比较。'
  document.title = 'Trace Studio · '+document.querySelector('h1').textContent
}
function loadRoute(text) {
  const data = TraceRoute.parse(text)
  mode(true)
  routeText = text
  resetPoster()
  $('restore').hidden = false
  $('source').textContent = text.trim() === traceRouteExample.trim() ? 'Route Race · 合成示例' : 'Route Race · 导入地图'
  RoutePlayer.load(data)
}
$('routeDemo').onclick = () => loadRoute(traceRouteExample)
function loadReport(data) {
  mode(false)
  routeText = ''
  resetPoster()
  report = data
  summary = TraceReport.compare(report)
  const synthetic = report.source === 'synthetic'
  $('source').textContent = synthetic ? '合成示例 · 非实测' : '自定义数据'
  $('restore').hidden = synthetic
  $('filter').checked = false
  renderChart()
  renderSummary()
  renderRows()
  seek(duration)
}
function renderChart() {
  const max = Math.max(...summary.rows.flatMap(({a,b})=>[a.ms,b.ms]), 0.04)
  const unit = Math.pow(10,Math.floor(Math.log10(max/4)))
  const step = Math.ceil(max/4/unit)*unit
  const scale = 4*step
  $('ticks').replaceChildren()
  for (let i=0;i<=4;i++) {
    const n = step*i
    node('span',$('ticks'),n>=10000 ? n/1000+'k' : time(n)).style.left = (25*i)+'%'
  }
  $('chart').replaceChildren()
  tracks = summary.rows.map(({a,b})=>{
    const row = node('div',$('chart'),undefined,'row')
    node('span',row,a.name,'case').title = a.name
    const pair = node('div',row,undefined,'tracks')
    const group = [a,b].map(item => {
      const track = node('div',pair,undefined,'track'+(item.ok?'':' fail'))
      const bar = node('div',track,undefined,'bar')
      const val = node('div',track,undefined,'val')
      const width = (item.ms/scale*100)+'%'
      bar.style.width = val.style.left = width
      val.innerHTML = icon(item.ok?'check':'close')
      node('span',val,String(item.ms))
      return {bar,val,track}
    })
    return group[1]
  })
}
function renderSummary() {
  $('versions').replaceChildren()
  for (const [run,pass,label] of [[report.before,summary.passedBefore,'变更前'],[report.after,summary.passedAfter,'变更后']]) {
    const area = node('div',$('versions'))
    const top = node('div',area,undefined,'ver')
    node('span',top,label+' · '+run.version).title = run.version
    const score = node('strong',top,pass)
    node('small',score,' / '+run.cases.length+' 通过')
    const blocks = node('div',area,undefined,'blocks')
    for (const c of run.cases) {
      const box = node('div',blocks,undefined,c.ok ? '' : 'no')
      box.title = c.name+' · '+(c.ok?'通过':'失败')
      box.innerHTML = icon(c.ok?'check':'close')
    }
  }
  for (const key of ['fixed','broken']) {
    $(key).textContent = summary[key]
    $(key).className = summary[key] ? (key==='fixed'?'good':'bad') : ''
  }
  const {percent,oldTime,newTime,matched} = summary
  $('delta').hidden = percent===null
  if (percent!==null) {
    const abs = Math.abs(percent)
    const change = abs>0 && abs<0.01 ? '<0.01' : time(abs)
    $('delta').textContent = (percent<0?'↓ ':percent>0?'↑ ':'')+change+'%'
    $('delta').className = percent<0?'good':percent>0?'bad':''
  }
  $('totals').textContent = matched ? time(oldTime) : '—'
  if (matched) {
    node('span',$('totals'),'→')
    $('totals').append(time(newTime))
    node('small',$('totals'),' ms')
  }
  $('matched').textContent = !matched ? '没有两版都通过的用例。' :
    '仅汇总两版均通过的 '+matched+' 项用例。'+(oldTime===0?'基线为零，不计算百分比。':'')
}
function renderRows() {
  const labels = {matched:'保持通过',broken:'新增失败',fixed:'恢复通过',unresolved:'持续失败'}
  $('body').replaceChildren()
  $('oldVersion').textContent = report.before.version
  $('newVersion').textContent = report.after.version
  for (const {a,b,key} of summary.rows) {
    if ($('filter').checked && a.ok === b.ok) continue
    const row = node('tr',$('body'))
    node('td',row,a.name).title = a.name
    for (const c of [a,b]) {
      const td = node('td',row)
      const mark = node('span',td,undefined,c.ok?'good':'bad')
      mark.innerHTML = icon(c.ok?'check':'close')
      mark.setAttribute('role','img')
      mark.setAttribute('aria-label',c.ok?'通过':'失败')
      td.append(time(c.ms)+' ms')
    }
    node('span',node('td',row),labels[key],'tag '+(key==='fixed'?'good':b.ok?'':'bad'))
    const diff = b.ms-a.ms
    node('td',row,key==='matched'?(diff>0?'+':'')+time(diff)+' ms':'—')
  }
  $('empty').hidden = !!$('body').children.length
  $('count').textContent = $('body').children.length
}
function seek(value) {
  position = Math.min(duration, Math.max(0,value))
  $('scrub').value = position
  $('scrub').style.setProperty('--progress',position/duration*100+'%')
  $('position').textContent = '0:0'+Math.floor(position/1000)
  $('scrub').setAttribute('aria-valuetext',(position/1000).toFixed(1)+' 秒')
  const phase = position<2000 ? 0 : position<5000 ? 1 : 2
  document.querySelectorAll('[data-time]').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===phase)))
  tracks.forEach(({bar,val,track},i) => {
    const progress = Math.min(1,Math.max(0,(position-2000-i*2000/tracks.length)/750))
    bar.style.transform = 'scaleX('+(1-(1-progress)**3)+')'
    val.style.opacity = String(Math.max(0,progress*4-3))
    track.style.visibility = progress ? 'visible':'hidden'
  })
}
function pause() {
  cancelAnimationFrame(frame)
  playing = false
  $('play').innerHTML = icon('play')
  $('play').setAttribute('aria-label','播放')
}
function tick(now) {
  seek(position+(now-last)*Number($('speed').value))
  last = now
  if (position>=duration) pause()
  else frame = requestAnimationFrame(tick)
}
$('play').onclick = () => {
  if (playing) return pause()
  if (position>=duration) seek(0)
  playing = true
  $('play').innerHTML = icon('pause')
  $('play').setAttribute('aria-label','暂停')
  last = performance.now()
  frame = requestAnimationFrame(tick)
}
$('scrub').oninput = () => {pause();seek(Number($('scrub').value))}
document.querySelectorAll('[data-time]').forEach(el=>el.onclick=()=>{
  pause()
  seek(Number(el.dataset.time)+(el.dataset.time==='2000'?2750:0))
})
$('filter').onchange = renderRows
function saveSVG(contents,filename) {
  const url = URL.createObjectURL(new Blob([contents],{type:'image/svg+xml;charset=utf-8'}))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  try { link.click() }
  finally { setTimeout(()=>URL.revokeObjectURL(url),30000) }
}
$('export').onclick = () => {
  const contents = routeText ? RoutePlayer.exportSVG() : TraceExport.renderSVG(report)
  saveSVG(contents,routeText ? 'route-'+RoutePlayer.algorithm()+'.svg' : 'trace-'+report.source+'.svg')
  notify('已生成 8 秒循环 SVG，可用浏览器打开。')
}
// Keep the last verified file separate from editable JSON and the live scrubber.
const narrowPoster=matchMedia('(max-width:730px)')
let layoutChosen=false
$('posterLayout').value=narrowPoster.matches?'tall':'wide'
narrowPoster.addEventListener('change',()=>{
  if (layoutChosen) return
  $('posterLayout').value=narrowPoster.matches?'tall':'wide'
  if (!$('posterImage').hidden) poster(false)
})
function resetPoster() {
  $('posterImage').hidden=true
  $('posterImage').removeAttribute('src')
  $('posterPreview').setAttribute('aria-expanded','false')
  $('posterPreview').textContent='预览'
  $('posterError').hidden=true
}
function poster(download) {
  if (!routeText) return
  const mode=$('posterMode').value, layout=$('posterLayout').value
  try {
    const svg=RouteStatic.renderSVG(routeText,mode,layout)
    $('posterError').hidden=true
    if (download) {
      saveSVG(svg,'route-'+mode+'-'+layout+'.svg')
      notify('已生成'+(mode==='weighted'?'加权':'等权')+'三算法静态图，含 RR1 实验码。')
    } else {
      const img=$('posterImage')
      img.alt=(mode==='weighted'?'加权':'等权')+'终局。三算法数值见下方终局对照。'
      img.className=layout
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
      img.hidden=false
      $('posterPreview').setAttribute('aria-expanded','true')
      $('posterPreview').textContent='收起'
    }
  } catch {
    $('notice').hidden=true
    resetPoster()
    $('posterError').textContent='未能生成静态图。请检查计费规则和浏览器的下载设置后重试。'
    $('posterError').hidden=false
  }
}
$('exportStatic').onclick=()=>poster(true)
$('posterPreview').onclick=()=>$('posterImage').hidden?poster(false):resetPoster()
$('posterMode').onchange=$('posterLayout').onchange=event=>{
  if (event.target.id==='posterLayout') layoutChosen=true
  if (!$('posterImage').hidden) poster(false)
  else $('posterError').hidden=true
}
function example() { loadReport(TraceReport.parse(JSON.stringify(traceExample),true)) }
$('restore').onclick = () => routeText ? loadReport(report) : example()
$('import').onclick = () => {
  pause()
  RoutePlayer.pause()
  $('error').textContent = ''
  $('json').value = routeText || (report.source==='custom' ? JSON.stringify({before:report.before,after:report.after},null,2) : '')
  $('editor').showModal()
}
$('format').onclick = $('help').onclick = () => { pause(); RoutePlayer.pause(); $('guide').showModal() }
$('snippet').textContent = JSON.stringify({before:{version:'a',cases:[{name:'解析',ms:8,ok:false}]},after:{version:'b',cases:[{name:'解析',ms:9,ok:true}]}},null,2).replace(/\[\s+\{\s+/g,'[{').replace(/,\s+"/g,', "').replace(/\s+\}\s+\]/g,'}]').replace(/, "after"/,',\n  "after"')
document.querySelectorAll('.close').forEach(el=>el.onclick=()=>el.closest('dialog').close())
$('fill').onclick = () => { $('json').value = JSON.stringify(traceExample,null,2); $('error').textContent='' }
$('pick').onclick = () => $('file').click()
$('file').onchange = async () => {
  const file = $('file').files[0]
  if (!file) return
  $('file').value = ''
  $('json').value = ''
  $('error').textContent = ''
  if (file.size>TraceReport.limit) { $('error').textContent = '文件上限为 64 KiB';return }
  try { $('json').value = await file.text() }
  catch { $('error').textContent = '文件读取失败，请选择 UTF-8 JSON 文件。' }
}
$('apply').onclick = () => {
  try {
    const text = $('json').value
    if (new TextEncoder().encode(text).length > TraceReport.limit) throw new Error('输入上限为 64 KiB')
    let raw
    try { raw = JSON.parse(text) } catch { throw new Error('无法解析 JSON，请检查引号、逗号和括号') }
    if (raw && typeof raw==='object' && ('runs' in raw || 'codes' in raw || String(raw.schema).startsWith('route-race/'))) {
      loadRoute(text)
      $('editor').close()
      return
    }
    const input = TraceReport.parse(text)
    if (JSON.stringify([input.before,input.after])===JSON.stringify([traceExample.before,traceExample.after])) example()
    else loadReport(input)
    $('editor').close()
  } catch (err) { $('error').textContent = err.message }
}
example()
