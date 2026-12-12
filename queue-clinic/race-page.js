'use strict'
const $ = id => document.getElementById(id)
const { replay, take, policies, schedules } = RaceLab
const phase = {read:'查键', write:'试写', ack:'确认'}
const labels = {
  hit:'已有占位', miss:'查到空', skip:'跳过写入', conflict:'唯一键冲突',
  orphan:'只留占位', rollback:'占位已回滚', stopped:'中断未确认', hold:'暂缓确认'
}
let report, cursor
const slots = Array.from({length:6},(_,i)=>{
  const button = document.createElement('button')
  button.onclick = () => show(i+1)
  $('track').append(button)
  return button
})
for (const order of schedules) $('order').add(new Option(order,order))

function eventText(e) {
  if (e.event==='commit') return '提交 W'+e.actor
  if (e.event==='ackNew') return '确认 W'+e.actor
  if (e.event==='ackDuplicate') return '复用 '+e.acknowledgements.at(-1).ref
  return labels[e.event]
}

function row(body,title,values,highlight=false) {
  const tr = body.insertRow()
  const th = document.createElement('th')
  th.scope = 'row'
  th.textContent = title
  tr.append(th)
  for (const value of values) tr.insertCell().textContent = value
  if (highlight) tr.className='highlight'
}

function insight([plain,unique,atomic]) {
  if (!cursor) return '先预测三组最终会有几笔业务提交。点“下一步”按顺序走，或自己选择 A 和 B。'
  const trigger = report.cut !== 'none' && !report.traces.unique.slice(0,cursor).some(e=>e.event==='orphan') && cursor===6
    ? '唯一约束组中，本次指定的中断没有触发。' : ''
  if (atomic.event==='rollback') return '占位已插入，写业务前中断。前两组的占位已经单独提交。事务组撤销未提交的占位，未留下业务。'
  if (unique.event==='conflict') return unique.commits.length
    ? '两边初查都为空。唯一约束在实际写入时发现键冲突，阻止第二笔业务。到确认步骤还需核对已有提交。'
    : '唯一键冲突只说明占位存在。单独提交的占位仍在，但没有对应业务。事务组已释放占位，另一方可以接手。'
  if (cursor===2 && plain.requests===2) return 'A 和 B 都查到空。两份读数在下一次写入时可能已过时。先查到空不代表已经取得这个键。'
  if (cursor===6) {
    if (!unique.commits.length) return '唯一约束组只留下占位，业务没有生效，不能确认成功。事务组回滚后由另一方提交。'
    if (plain.commits.length===2) return '同样两次请求、两次确认。先查后写实际提交两笔，另外两组各一笔，且各有一次确认复用原提交。'+trigger
    if (plain.markers.length>plain.commits.length) return '无约束组还留有未完成的占位。比较占位与提交编号，不能只看最终提交总数。'+trigger
    return '后查的一方看见占位，三组都只提交一笔。这条顺序路径无法排除并发重复。换“双查空”再试。'+trigger
  }
  if (atomic.event==='ackDuplicate') return '这次确认复用已有业务凭证。它可能比写入者的确认更早到达。'
  if (plain.phase==='ack') return '确认只针对当前投递。未提交、未找到业务凭证或已中断时，不会把占位当成成功凭证。'
  if (plain.phase==='read') return '读数只描述当前可见的占位。另一个消费者仍可在下一步改变它。'
  return '对照占位和业务提交两行。WA、WB 分别由 A、B 写入，只有业务记录才计入提交次数。'
}

function show(at) {
  cursor = at
  const {order, traces} = report
  const sample = traces.plain
  const initial={requests:0,markers:[],commits:[],conflicts:0,acknowledgements:[]}
  const states = policies.map(p=>cursor ? traces[p][cursor-1] : initial)
  const counts = states[0]
  const finished = cursor===6
  $('now').textContent = cursor ? '第 '+cursor+' 步 · '+counts.actor+' '+phase[counts.phase]+(finished?' · 结局':'') : '开始前 · 0 / 6'
  $('requests').textContent='已接收 '+counts.requests+' / 2 份请求'
  for (const [i,b] of slots.entries()) {
    const e=sample[i]
    b.textContent=e.actor+' '+phase[e.phase]
    b.dataset.actor=e.actor
    b.classList.toggle('done', i<cursor)
    b.setAttribute('aria-label','第 '+(i+1)+' 步，'+b.textContent)
    if (i+1===cursor) b.setAttribute('aria-current','step')
    else b.removeAttribute('aria-current')
  }
  for (const actor of ['A','B']) {
    const next=sample.slice(cursor).find(e=>e.actor===actor)
    const button=$('take'+actor)
    button.disabled=!next
    button.textContent=next ? actor+' 先走 · '+phase[next.phase] : actor+' 已结束'
  }
  $('home').disabled=$('back').disabled=!cursor
  $('next').disabled=$('end').disabled=finished
  $('save').disabled=!finished
  $('fileNote').textContent=finished ? '已走完六步，可下载本次三组完整记录。' : '已走 '+cursor+' / 6 步。走到结局后可导出。'
  const table=$('statsBody')
  table.replaceChildren()
  row(table,'本步',states.map(e=>cursor?eventText(e):'—'))
  row(table,'占位者',states.map(e=>e.markers.join('、')||'—'))
  row(table,'业务提交',states.map(e=>e.commits.length ? e.commits.length+' 笔 · '+e.commits.join('、') : '0 笔'),true)
  row(table,'键冲突',states.map(e=>e.conflicts))
  row(table,'确认总数',states.map(e=>e.acknowledgements.length))
  row(table,'其中复用',states.map(e=>e.acknowledgements.filter(a=>a.duplicate).length))
  $('finding').textContent=insight(states)
  const history=$('events')
  history.replaceChildren()
  for (let i=0;i<cursor;i++) {
    const e=sample[i]
    row(history, (i+1)+' · '+e.actor+' '+phase[e.phase], policies.map(p=>eventText(traces[p][i])),i+1===cursor)
  }
  for (const b of document.querySelectorAll('[data-order]')) b.setAttribute('aria-pressed',String(b.dataset.order===order))
}

function start(order,at=0) {
  report=replay(order,$('cut').value)
  $('order').value=order
  show(at)
}
for (const b of document.querySelectorAll('[data-order]')) b.onclick=()=>start(b.dataset.order)
for (const id of ['order','cut']) $(id).onchange=()=>start($('order').value)
for (const a of ['A','B']) $('take'+a).onclick=()=>start(take(report.order,cursor,a),cursor+1)
$('home').onclick=()=>show(0)
$('back').onclick=()=>show(cursor-1)
$('next').onclick=()=>show(cursor+1)
$('end').onclick=()=>show(6)
$('save').onclick=()=>{
  if (cursor!==6) return
  const blob=new Blob([JSON.stringify(report)+'\n'],{type:'application/json'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='race-'+report.order+'-'+report.cut+'.json'
  document.body.append(link)
  try {
    link.click()
    $('fileNote').textContent='已请求下载 '+link.download+'。可用下方 SQLite 命令独立复核。'
  } finally {
    link.remove()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
}
$('cut').value='none'
start('ABABAB')
