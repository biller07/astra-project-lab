'use strict'
const $ = s => document.querySelector(s)
const cases = {
  timeout:{
    question:'没收到确认，能断定写入失败吗？',
    fault:'第 1 秒写入成功，但第一次确认丢失。处理开始 3 秒后，队列判为超时。',
    finding:'两边都超时一次、重试一次。按 M1 去重才避免了第二次写入。退避延后重投，最后一次确认从第 5 秒推迟到第 7 秒。'
  },
  poison:{
    question:'缺少必填字段，重试多少次才该停？',
    fault:'每次处理都在 1 秒后校验失败。输入不变，继续重试仍然失败。',
    finding:'修正前第 10 秒仍待重试。修正后在第 1、4、9 秒失败，随后转入死信队列等待排查。已知永久错误也可以直接隔离。'
  },
  duplicate:{
    question:'没有超时，为什么还会重复写入？',
    fault:'上游在第 0、3 秒分别投递一次 M1。两次投递都能收到确认。',
    finding:'两次都是外部入队，重试计数始终为零。复用同一个业务标识，第二次仍确认，但跳过了写入。只限制重试次数解决不了这种重复。'
  }
}
const kinds = {enqueue:0,retry:0,start:1,fail:1,apply:2,dedup:2,ack:3,timeout:3,dead:4}
const stations = ['排队','处理','写入','确认','死信']
const fields = {attempts:'尝试',timeouts:'超时',retries:'重投',applied:'业务写入',duplicates:'重复写入',skipped:'幂等跳过',dead:'转入死信'}
let frames, pos, handle = null
function el(tag,cls,text) {
  const node = document.createElement(tag)
  node.className = cls
  if (text!==undefined) node.textContent = text
  return node
}
function makeLane(fixed) {
  const lane = el('article',fixed?'fixed':'initial')
  const name = el('div','name')
  name.append(el('h3','',fixed?'修正后':'修正前'),el('span','',fixed?'退避 · 限次 · 幂等':'立即重试 · 不去重'))
  const rail = el('div','rail')
  for (const label of stations) rail.append(el('span','station',label))
  rail.append(el('div','marker','M1'))
  const line = el('div','feedback')
  line.append(el('strong','event'),el('span','running'))
  lane.append(name,rail,line,el('p','detail'))
  return lane
}
$('#lanes').append(makeLane(false),makeLane(true))
function stop() {
  clearInterval(handle)
  handle = null
  $('#play').textContent = pos===frames?.length-1?'↻ 重新播放':'▶ 播放对照'
}
function render(step) {
  pos = step
  const f = frames[pos], last = pos===frames.length-1
  $('#scrub').value = pos
  $('#stamp').textContent = 'T+'+f.time+'s · '+(pos+1)+'/'+frames.length
  $('#prev').disabled = $('#home').disabled = pos===0
  $('#next').disabled = $('#end').disabled = last
  if (last) stop()
  else if (handle===null) $('#play').textContent = '▶ 播放对照'
  f.events.forEach((e,k) => {
    const lane = $('#lanes').children[k]
    const n = kinds[e.kind]
    lane.dataset.kind = e.kind
    lane.querySelector('.rail').style.setProperty('--index',n)
    lane.querySelectorAll('.station').forEach((s,i) => s.classList.toggle('active',i===n))
    lane.querySelector('.event').textContent = (f.changed[k]?'':'上次事件 · ')+e.title
    lane.querySelector('.running').textContent = '尝试 '+e.stats.attempts+'　写入 '+e.stats.applied
    lane.querySelector('.detail').textContent = e.detail
  })
  const current = $('#rows [aria-current]')
  if (current) current.removeAttribute('aria-current')
  $('#rows').children[pos].setAttribute('aria-current','step')
}
function load(id) {
  stop()
  for (const btn of document.querySelectorAll('nav button')) btn.setAttribute('aria-pressed',btn.dataset.case===id)
  const setup = cases[id]
  $('#question').textContent = setup.question
  $('#fault').textContent = setup.fault
  $('#finding').textContent = setup.finding
  const a = QueueEngine.run(id,false), b = QueueEngine.run(id,true)
  frames = alignRuns(a,b)
  $('#scrub').max = frames.length-1
  $('#stats').replaceChildren()
  for (const [key,title] of Object.entries(fields)) {
    const cell = el('div',a.stats[key]===b.stats[key]?'':'changed')
    cell.dataset.field = key
    const pair = el('strong','')
    pair.append(el('span','',a.stats[key]),el('small','','→'),el('span','',b.stats[key]))
    cell.append(el('span','',title),pair)
    $('#stats').append(cell)
  }
  $('#rows').replaceChildren()
  frames.forEach((f,i) => {
    const row = el('button','columns')
    row.append(el('span','',f.time+' s'))
    f.events.forEach((e,k) => row.append(el('span','',f.changed[k]?e.title:'—')))
    row.onclick = () => {
      seek(i)
      $('.lab').scrollIntoView({block:'start'})
      $('#scrub').focus({preventScroll:true})
    }
    $('#rows').append(row)
  })
  render(0)
}
function seek(i) { stop();render(i) }
function play() {
  if (pos===frames.length-1) render(0)
  $('#play').textContent = 'Ⅱ 暂停'
  handle = setInterval(() => render(pos+1), 1000/Number($('#speed').value))
}
$('#speed').onchange = () => {
  if (handle!==null) { stop(); play() }
}
$('#play').onclick = () => handle===null?play():stop()
$('#prev').onclick = () => seek(pos-1)
$('#next').onclick = () => seek(pos+1)
$('#home').onclick = () => seek(0)
$('#end').onclick = () => seek(frames.length-1)
$('#scrub').oninput = e => seek(Number(e.target.value))
for (const btn of document.querySelectorAll('nav button')) btn.onclick = () => load(btn.dataset.case)
document.addEventListener('visibilitychange',() => {if (document.hidden) stop()})
load('timeout')
