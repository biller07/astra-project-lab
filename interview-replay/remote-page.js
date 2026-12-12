'use strict'
const $ = selector => document.querySelector(selector)
const exercise = RemoteDrill.create()
let english = location.hash === '#en'
const t = (zh, en) => english ? en : zh
const labels = {
  none: ['远端肯定没执行', 'It definitely did not run'],
  done: ['远端肯定已执行', 'It definitely ran'],
  unknown: ['证据不足，无法判断', 'Insufficient evidence'],
  blind: ['无条件重试', 'Retry unconditionally'],
  keyed: ['远端按稳定键去重', 'Remote deduplication'],
  reconcile: ['事后核对再决定', 'Reconcile first'],
  normal: ['约定有效', 'Contracts hold'],
  expired: ['去重键过期', 'Key expired'],
  inconclusive: ['查询无结论', 'Inconclusive lookup']
}
const label = id => t(...labels[id])

function el(tag, text, cls) {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}

function options(ids, action, selected, name) {
  const group = el('div', undefined, selected ? 'switch' : 'choices')
  group.setAttribute('role', 'group')
  group.setAttribute('aria-label', name)
  for (const id of ids) {
    const button = el('button', label(id))
    button.id = 'pick-' + id
    if (selected) button.setAttribute('aria-pressed', String(id === selected))
    button.onclick = () => {
      action(id)
      draw(selected ? button.id : 'title')
    }
    group.append(button)
  }
  return group
}

function localPanel(v) {
  const panel = el('section', undefined, 'panel log')
  panel.append(el('h2', t('本地日志', 'Local log')),
    el('p', t('给合成画板加一块蓝砖。K7 标识这次业务，A1 标识首次请求。', 'Add one blue tile to a synthetic board. K7 identifies the operation and A1 its first request.')),
    el('pre', v.local.join('\n')),
    el('p', t('第 4 秒等候超时。第 5 秒，本地仍把 K7 列为待确认。', 'The wait expires at 4 s. At 5 s the local record still says pending.')))
  return panel
}

function opening(v) {
  const grid = el('div', undefined, 'opening')
  const panel = el('section', undefined, 'panel')
  const judge = v.stage === 'judge'
  const name = judge ? t('只看这四行，哪句站得住？', 'What do these four lines establish?') :
    t('你准备怎样处理 K7？', 'How would you handle K7?')
  panel.append(el('h2', name))
  if (judge) {
    panel.append(el('p', t('先做判断。下一步挑选处理方案，最后才展开远端证据。', 'Make a call, then choose a response. The remote evidence is still sealed.')),
      options(['none', 'done', 'unknown'], exercise.judge, null, name))
  } else {
    panel.append(el('p', t('刚才选择了「', 'Your call was “') + label(v.choice) + t('」。', '”.'), 'picked'),
      el('p', t('先选一种方案。随后用两种可能的远端记录检验它。', 'Pick one approach. Test it against two possible remote histories.')),
      options(RemoteDrill.policies, exercise.select, null, name))
  }
  grid.append(localPanel(v), panel)
  return grid
}

function eventText(e) {
  switch (e.kind) {
    case 'lookup': return t('查询 A1 → ', 'Look up A1 → ') + e.result
    case 'send': return t('重发 ', 'Resend ') + e.request + ' · ' + e.key + ' · ' + e.payload
    case 'apply': return t('新增提交 ', 'New effect ') + e.receipt
    case 'reuse': return t('命中原记录，返回 ', 'Return existing receipt ') + e.receipt
    case 'accept': return t('确认已有 ', 'Accept ') + e.receipt + t('，不再发', ' and stop')
    case 'hold': return t('保留待核对，不自动重发', 'Keep pending without a retry')
  }
}

function count(run) {
  const n = run.receipts.length
  return n + t(' 次', n === 1 ? ' effect' : ' effects') +
    (run.pending ? t(' · 待核对', ' · pending') : n > 1 ? t(' · 重复', ' · duplicate') : '')
}

function worldPanel(run) {
  const panel = el('section', undefined, 'panel world')
  panel.dataset.world = run.world
  const proof = run.proof
  const empty = proof.status === 'CLOSED_EMPTY'
  const result = el('strong', count(run), run.pending ? 'pending' : run.receipts.length > 1 ? 'duplicate' : 'single')
  const proofText = [proof.request, proof.key, proof.payload, proof.status, proof.receipt].filter(Boolean).join(' · ')
  panel.append(el('h2', empty ? t('A　未执行', 'A　No effect') : t('B　已执行，响应丢失', 'B　Applied, reply lost')),
    el('code', proofText, 'proof'),
    el('p', empty ? t('远端明确证明 A1 未执行，且已关闭，不能迟到生效。', 'The peer confirms A1 never ran and is closed against later execution.') :
      t('R1 证明业务已提交。响应丢失是另设的模拟故障。', 'R1 proves a commit. The lost reply is a separate simulated fault.')))
  const list = el('ol', undefined, 'events')
  for (const e of run.events) list.append(el('li', eventText(e)))
  const line = el('div', undefined, 'line totals')
  line.append(el('span', t('实际生效', 'Actual effects')), result)
  panel.append(list, line, el('p', t('写请求 ', 'Write attempts ') + run.attempts + t(' 次　·　凭证 ', '　·　Receipts ') +
    (run.receipts.map(r => r.ref + ' (' + r.request + ')').join(', ') || '—'), 'refs'))
  return panel
}

function comment(v) {
  if (v.policy === 'blind') return t(
    '两次请求都带 K7，但远端不检查它。B 中 R1 与 R2 是两次独立提交。事后查到重复也无法自动撤销。',
    'Both attempts carry K7, but the peer ignores it. B has two distinct effects. Finding the duplicate later does not undo it.')
  if (v.policy === 'keyed') return v.condition === 'expired' ? t(
    'B 的 R1 仍在，K7 的映射却已过期。相同的键也可能产生 R2。重试窗口必须落在保留期内。',
    'B still has R1, but its K7 mapping expired. Even the same key can produce R2. Retention must cover retries.') : t(
    '远端从首次请求起把 K7、相同业务内容和提交结果一起记录。有效期内复用 K7 会返回原凭证。只有成功提交才占用这个键。',
    'From the first request, the peer records K7, the payload and effect together. A retained key returns the original receipt. Only a successful effect claims the key.')
  return v.condition === 'inconclusive' ? t(
    '查询只返回 UNKNOWN。两边都暂停，不把暂时查不到当成未执行。下方实际次数仅供复盘，调用方仍不知道结果。',
    'Both lookups return UNKNOWN. Hold both operations. No match is not a final negative. Actual effects are visible only to the reviewer.') : t(
    '先查 A1 的终态。只有确认原请求绝不会再生效时才补发。已提交就沿用凭证。核对需要额外查询和可信的终态约定。',
    'Check the final state of A1 first. Retry only when the old request cannot take effect later. Accept a proven commit. This costs a lookup and requires authoritative finality.')
}

function comparison(v) {
  const section = el('section', undefined, 'panel compare-all')
  const table = el('table')
  table.createCaption().textContent = t('三个方案的最终业务次数', 'Final effects by policy')
  const header = table.createTHead().insertRow()
  for (const name of [t('方案','Policy'), t('A 未执行','A Empty'), t('B 响应丢失','B Reply lost')]) {
    const cell = el('th', name)
    cell.scope = 'col'
    header.append(cell)
  }
  const body = table.createTBody()
  for (const row of v.rows) {
    const tr = body.insertRow()
    tr.dataset.strategy = row.id
    if (row.id === v.policy) tr.className = 'active'
    const title = el('th', label(row.id))
    title.scope = 'row'
    tr.append(title)
    for (const r of row.cases) tr.insertCell().textContent = count(r)
  }
  const oral = el('details')
  oral.append(el('summary', t('45 秒口述 · 为什么不直接再发？', '45-second explanation · Why not just retry?')),
    el('p', t('先指出两边共同的本地证据，再用 R1 和 R2 解释一个错误决定。最后说明谁负责去重、键需保留多久，以及查不到终态时如何处理。',
      'Identify the shared local evidence. Use R1 and R2 to explain a bad decision. Name who enforces deduplication, how long the key must last and what to do without a final lookup.')),
    el('p', t('同一个业务键只能对应同一份业务内容。重复请求必须使用同一作用域和键，远端需要原子记录结果并拒绝内容冲突。本地事务无法单独保证这些条件。',
      'A key must identify one payload in the same scope. The peer must atomically record the effect and reject conflicting payloads. A local transaction alone cannot do that.')))
  section.append(table, oral)
  return section
}

function review(v) {
  const box = el('div')
  const details = el('details', undefined, 'original')
  details.append(el('summary', t('回看共同日志与初判 · ', 'Local log and first call · ') + label(v.choice)), el('pre', v.local.join('\n')))
  box.append(details, el('p', t('证据不足。超时只说明本地没等到响应。下面是两种独立推演，只有核对方案会在决定前读取远端终态。',
    'Insufficient evidence. A timeout only tells us no reply arrived in time. These are alternative histories. Only reconciliation consults the final record before deciding.'), 'lead'))
  const config = el('div', undefined, 'config')
  for (const [name, ids, action, chosen] of [
    [t('应对方案','Policy'), RemoteDrill.policies, exercise.select, v.policy],
    [t('协作条件','Peer contract'), RemoteDrill.conditions, exercise.change, v.condition]
  ]) {
    const row = el('div', undefined, 'controls')
    row.append(el('strong', name), options(ids, action, chosen, name))
    config.append(row)
  }
  const pair = el('div', undefined, 'pair')
  pair.append(...v.rows.find(row => row.id === v.policy).cases.map(worldPanel))
  const insight = el('p', comment(v), 'insight')
  insight.setAttribute('role', 'status')
  box.append(config, pair, insight, comparison(v))
  return box
}

function draw(focusId) {
  const v = exercise.view()
  const step = ['judge', 'choose', 'review'].indexOf(v.stage)
  document.documentElement.lang = t('zh-CN', 'en')
  document.title = 'Interview Replay · ' + t('远端超时', 'Remote timeout')
  $('#lang').textContent = t('English', '中文')
  $('#reset').hidden = step === 0
  $('#reset').textContent = t('重新判断', 'Start over')
  $('#title').textContent = step === 2 ? t('同一份日志，两种远端结果', 'One log, two remote outcomes') :
    t('请求超时，远端执行了吗？', 'The request timed out. Did it run?')
  const stages = [t('读日志', 'Read log'), t('选方案', 'Choose'), t('对照结果', 'Compare')]
  $('#progress').replaceChildren(...stages.map((title, i) => {
    const li = el('li', '0' + (i + 1) + '　' + title)
    if (i === step) li.setAttribute('aria-current', 'step')
    return li
  }))
  $('#workspace').replaceChildren(step === 2 ? review(v) : opening(v))
  $('#privacy').textContent = t('离线合成推演 · 不发请求，不保存选择。只模拟一笔业务和至多一次重试，假定补发成功，无并发或真实服务。',
    'Offline synthetic exercise. No requests or saved choices. One operation, at most one successful retry, no concurrency or live service.')
  if (focusId) $('#' + focusId).focus({preventScroll: focusId !== 'title'})
}

$('#lang').onclick = () => { english = !english; draw('lang') }
$('#reset').onclick = () => { exercise.reset(); draw('title') }
window.addEventListener('pagehide', () => { exercise.reset(); draw() })
draw()
