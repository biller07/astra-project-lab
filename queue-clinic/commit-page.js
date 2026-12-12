'use strict'
const $ = selector => document.querySelector(selector)
const { plans, policies, compare } = CommitLab
const names = { early: '早记', late: '晚记', atomic: '原子处理' }
const labels = { mark: '标记 M1', write: '提交业务', stage: '暂存两项', commit: '一起提交', ack: '确认' }
const scenes = {
  between: {
    cut: 0,
    premise: '第一步完成就中断。原子组此时只有暂存。队列等不到确认，超时后重投一次。',
    question: '为什么三组最后都有标记和确认，业务提交次数却不同？回到中断那一步，逐组说出重投时能看到什么。',
    reason: '早记只留下标记，重投误跳过，漏写。晚记只留下 W1，重投查不到标记，又写了 W2。原子组丢弃暂存，重投才把 W1 和标记一起提交。'
  },
  beforeAck: {
    cut: 1,
    premise: '两步均完成，发确认前中断。队列等不到确认，超时后重投一次。',
    question: '这里三组都只提交一次。这个结果能证明标记顺序不重要吗？换一个中断点反驳或支持你的判断。',
    reason: '三组都已完成业务与标记，重投查到标记，直接跳过写入。把中断点提前到两步之间，才能观察早记的漏写和晚记的重复提交。'
  },
  none: {
    cut: -1,
    premise: '对照组全程不中断。M1 正常送达，处理完成后队列收到确认。',
    question: '只看正常路径能发现哪些问题？要区分漏写和重复写入，你会在哪一步插入中断，记录哪些量？',
    reason: '三组正常执行时都只提交一次。应在第一次操作后中断，逐项核对保留下来的写入和标记，再观察重投、第二次处理与最终确认。'
  }
}
const phases = { receive: '接收消息', lookup: '查去重标记', first: '第一步', second: '第二步',
  crash: '消费者中断', timeout: '等待确认超时', ack: '队列收到确认' }
const info = {
  receive: '首次投递 M1', retry: '重投同一条 M1', hit: '命中标记', miss: '没找到标记',
  mark: '记下 M1 标记', stage: '暂存两项，尚未提交', commit: '业务与标记一起生效',
  skip: '命中标记，跳过写入', timeout: '未收到确认，等待重投', ack: '已发出并收到确认'
}
const outcomes = ['漏写', '提交一次', '重复写入']
let fault = 'between'
let frames = []
let index = 0
let timer = null
let guesses = []

function el(tag, text, cls) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  if (cls) node.className = cls
  return node
}

function predict(policy) {
  const row = el('div', undefined, 'choice')
  const title = el('h3', names[policy])
  const path = el('div', undefined, 'path')
  const group = el('fieldset')
  group.append(el('legend', names[policy] + '最终业务提交次数', 'sr'))
  const cut = scenes[fault].cut
  const steps = [...plans[policy], 'ack']
  steps.forEach((op, i) => {
    path.append(el('span', labels[op], i > cut && cut >= 0 ? 'later' : ''))
    if (i < steps.length - 1) path.append(el('b', i === cut ? '中断' : '→', i === cut ? 'break' : 'arrow'))
  })
  for (let n = 0; n <= 2; n++) {
    const label = el('label')
    const input = el('input')
    input.type = 'radio'
    input.name = policy
    input.value = n
    input.autocomplete = 'off'
    label.append(input, el('span', n + ' 次'))
    group.append(label)
  }
  row.append(title, path, group)
  return row
}

function checkChoices() {
  const left = policies.length - document.querySelectorAll('#choices :checked').length
  $('#hint').textContent = left ? '还有 ' + left + ' 组待预测。切换场景会清空选择。' : '已选好三组。回放时可逐步核对或直接看结局。'
  $('#reveal').disabled = left > 0
}

function stop() {
  clearInterval(timer)
  timer = null
  $('#play').textContent = frames.length && index === frames.length - 1 ? '重播' : '播放'
}

function reset() {
  stop()
  frames = []
  guesses = []
  index = 0
  $('#replay').hidden = true
  $('#predict').hidden = false
  $('#conclusion').hidden = true
  $('#review').open = false
  for (const id of ['step','readout','explain','question','reason','count']) $('#' + id).replaceChildren()
  for (const button of document.querySelectorAll('[data-fault]')) {
    button.setAttribute('aria-pressed', String(button.dataset.fault === fault))
  }
  $('#premise').textContent = scenes[fault].premise
  $('#choices').replaceChildren(...policies.map(predict))
  checkChoices()
}

function describe(e) {
  if (e.held) return '已跳过，本步无新事件'
  if (e.kind === 'write') return '提交业务 ' + e.writes.at(-1)
  if (e.kind === 'crash') {
    if (e.marked && e.writes.length) return '业务和标记都保留'
    if (e.marked) return '只留下标记'
    if (e.writes.length) return '只留下业务提交'
    return '暂存丢弃，两项都未提交'
  }
  return info[e.kind]
}

function lane(e, i) {
  const row = el('div', undefined, 'lane')
  row.dataset.policy = e.policy
  row.dataset.kind = e.held ? 'hold' : e.kind
  const head = el('div', undefined, 'lane-head')
  head.append(el('h3', names[e.policy]), el('span', '预测 ' + guesses[i] + ' 次'))
  const figures = el('dl')
  const fields = [
    ['业务提交', e.writes.length + ' 次' + (e.writes.length ? ' · ' + e.writes.join('、') : '')],
    ['去重标记', e.marked ? '已记' : '未记'],
    ['队列确认', e.acked ? '已确认' : '未确认']
  ]
  for (const [name, value] of fields) {
    const cell = el('div')
    cell.append(el('dt', name), el('dd', value))
    figures.append(cell)
  }
  const line = el('p', e.acked ? outcomes[e.writes.length] : describe(e), 'event-text')
  if (e.acked) line.classList.add(e.writes.length === 1 ? 'once' : 'risk')
  row.append(head, figures, line)
  return row
}

function explain({ attempt, phase, lanes }) {
  if (phase === 'crash') return '只保留已经提交的状态。对照每组的标记和业务提交，预测重投会走哪条分支。'
  if (phase === 'timeout') return '超时只说明没有收到确认。下一步仍投递相同的业务标识 M1。'
  if (phase === 'lookup') return '消费者只根据 M1 标记决定是否跳过，不会重新核实业务是否已经生效。'
  if (phase === 'first' && lanes.some(e => e.staged)) return '原子组仍在事务内。暂存内容对下一位消费者不可见，尚不计入业务提交。'
  if (phase === 'second') return '各组的业务和标记分栏显示。原子组只有一次共同生效的提交点，队列确认仍需另发。'
  if (phase === 'ack') return '各组最终确认均为 1 次。业务提交按组独立编号，W1 和 W2 是同一消息的两次提交。'
  return attempt === 1 ? '各组从空状态开始。操作按逻辑步骤对齐，不表示实际耗时。' : '这是首次重投，也是第二次处理。观察上次中断后保留的状态。'
}

function render(i) {
  index = i
  const frame = frames[i]
  const last = i === frames.length - 1
  const caption = (frame.attempt === 1 ? '首次处理' : '重投处理') + ' · ' + phases[frame.phase]
  $('#step').textContent = caption
  $('#count').textContent = (i + 1) + ' / ' + frames.length
  $('#cursor').value = i
  $('#cursor').setAttribute('aria-valuetext', $('#count').textContent + ' ' + caption)
  $('#readout').replaceChildren(...frame.lanes.map(lane))
  $('#explain').textContent = explain(frame)
  $('#prev').disabled = i === 0
  $('#end').disabled = $('#next').disabled = last
  $('#conclusion').hidden = !last
  $('#review').open = false
  $('#question').textContent = last ? scenes[fault].question : ''
  $('#reason').textContent = ''
  if (last) stop()
  else if (timer === null) $('#play').textContent = '播放'
}

function seek(i) {
  stop()
  render(i)
}

for (const button of document.querySelectorAll('[data-fault]')) {
  button.onclick = () => {
    if (button.dataset.fault === fault) return
    fault = button.dataset.fault
    reset()
  }
}
$('#choices').onchange = checkChoices
$('#reveal').onclick = () => {
  guesses = Array.from(document.querySelectorAll('#choices :checked'), input => Number(input.value))
  if (guesses.length !== policies.length) return
  frames = compare(fault)
  $('#predict').hidden = true
  $('#replay').hidden = false
  $('#cursor').max = frames.length - 1
  $('#cut').hidden = fault === 'none'
  render(0)
  $('#step').focus()
}
$('#review').ontoggle = () => {
  $('#reason').textContent = $('#review').open && !$('#conclusion').hidden ? scenes[fault].reason : ''
}
$('#reset').onclick = () => { reset(); $('#task').focus() }
$('#cursor').oninput = e => seek(Number(e.target.value))
$('#prev').onclick = () => seek(index - 1)
$('#next').onclick = () => seek(index + 1)
$('#end').onclick = () => seek(frames.length - 1)
$('#cut').onclick = () => seek(frames.findIndex(f => f.phase === 'crash'))
$('#play').onclick = () => {
  if (timer !== null) return stop()
  if (index === frames.length - 1) render(0)
  $('#play').textContent = '暂停'
  timer = setInterval(() => render(index + 1), 1450)
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stop() })
window.addEventListener('pagehide', reset)
reset()
