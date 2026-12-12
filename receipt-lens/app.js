(() => {
  'use strict'
  const $ = id => document.getElementById(id)
  const node = (tag, cls, text) => {
    const el = document.createElement(tag)
    if (cls) el.className = cls
    if (text !== undefined) el.textContent = text
    return el
  }
  const paths = {
    swap: 'M3 7h17l-4-4M21 17H4l4 4',
    shield: 'M12 3 20 6V12Q19 18 12 21 5 18 4 12V6Z M8.5 12l2.3 2.4 4.9-5.2',
    book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    folder: 'M3 17V6a2 2 0 0 1 2-2h5l2.4 3H18a2 2 0 0 1 2 2v1M3 18l2-7h17l-2.3 8H4Z',
    import: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6 M12 18v-7m-3 3 3-3 3 3',
    download: 'M12 3v12m-5-5 5 5 5-5 M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',
    search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0z M16 16l5 5',
    reset: 'M4 10a8.5 8.5 0 1 1 .6 6M4 4v6h6',
    x: 'M6 6l12 12M6 18 18 6', play: 'M6 4v16l14-8Z', pause: 'M7 5v14M17 5v14',
    next: 'M9 5l7 7-7 7', back: 'M15 5l-7 7 7 7',
    ok: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M8 12l2.8 2.8 5.5-5.6',
    damaged: 'M10.3 4.2a2 2 0 0 1 3.4 0l8 13.3a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z M12 9v4.5M12 17h.01',
    duplicate: 'M11 9h8q2 0 2 2v8q0 2-2 2h-8q-2 0-2-2v-8q0-2 2-2Z M5 15q-2 0-2-2V5q0-2 2-2h8q2 0 2 2',
    unverified: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M9 9a3 3 0 1 1 4 3q-1 .45-1 2M12 17h.01',
    image: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2Z M3 17l6-6 5 5 3-3 4 4M16 9h.1',
    audio: 'M9 17V6l11-2v11M9 17a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M20 15a3 2.5 0 1 1-6 0 3 2.5 0 1 1 6 0M9 10l11-2',
    video: 'M4 6h11v12H4q-1 0-1-1V7q0-1 1-1ZM15 10l6-3v10l-6-3',
    sheet: 'M3 5h18v14H3z M3 10h18M3 14.5h18M9 5v14',
    doc: 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6'
  }
  paths.extra = paths.doc + ' M9 14h6m-3-3v6'
  paths.missing = paths.doc + ' M9 14h6'
  function icon(key) {
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns, 'svg')
    const path = document.createElementNS(ns, 'path')
    svg.setAttribute('class', 'ico')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('stroke', 'currentColor')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('stroke-linejoin', 'round')
    svg.setAttribute('fill', key === 'play' ? 'currentColor' : 'none')
    path.setAttribute('d', paths[key])
    svg.append(path)
    return svg
  }
  document.querySelectorAll('[data-icon]').forEach(el => el.replaceWith(icon(el.dataset.icon)))
  const auditLabels = { ok:'通过', missing:'缺失', damaged:'损坏', extra:'额外', duplicate:'重复', unverified:'待核查' }
  const pairLabels = { afterOnly:'仅在后次', beforeOnly:'仅在前次', changed:'内容变化', uncertain:'无法确认', same:'内容一致' }
  const pairIcons = {afterOnly:'next', beforeOnly:'back', changed:'damaged', uncertain:'unverified', same:'ok'}
  let labels = auditLabels, comparing = false, pair
  const order = ['missing', 'damaged', 'unverified', 'extra', 'duplicate', 'ok']
  const pageSize = 40
  let rows = [], page = 0, filter = '', report
  let locationReport, showGroup
  let task, waiting, playTimer, playing = false, forwarded, proofRun, proofReport
  const showError = text => {
    $('message').hidden = !text
    $('message').textContent = text
  }

  function formatSize(bytes) {
    if (bytes == null) return '—'
    if (bytes < 1024) return bytes + ' B'
    const i = Math.min(4, Math.floor(Math.log2(bytes) / 10))
    return +(bytes / (1024 ** i)).toFixed(2) + ' ' + ['B','KB','MB','GB','TB'][i]
  }
  function glyph(name) {
    const ext = name.toLowerCase().split('.').pop()
    const kind = /^(jpg|jpeg|svg|gif|png|webp|heic|avif)$/.test(ext) ? 'image'
      : /^(mp3|wav|m4a|flac|ogg)$/.test(ext) ? 'audio'
      : /^(mp4|mov|webm|avi)$/.test(ext) ? 'video'
      : /^(csv|tsv|xlsx)$/.test(ext) ? 'sheet' : 'doc'
    const el = node('span', 'glyph ' + kind)
    el.append(icon(kind))
    return el
  }
  function displayRow(row) {
    const tr = node('tr')
    const name = node('div', 'name')
    name.append(glyph(row.name), node('bdi', '', row.name))
    const tags = node('div', 'tags')
    for (const key of row.keys) tags.append(node('span', 'tag ' + key, labels[key]))
    const cell = child => {
      const td = node('td')
      td.append(child)
      tr.append(td)
      return td
    }
    cell(name)
    cell(tags)
    if (row.sides) {
      for (const entry of row.sides) {
        if (!entry) { cell('未列出'); continue }
        if (entry.pending) { cell('未完成'); continue }
        const td = cell(formatSize(entry.bytes))
        td.title = entry.bytes.toLocaleString('zh-CN') + ' 字节'
        const evidence = !entry.sha256 ? '无摘要' : pair.demo ? entry.sha256.slice(0, 8) + '…' : '含摘要'
        td.append(node('small', 'evidence', evidence))
      }
    } else {
      for (const bytes of [row.expected, row.bytes]) {
        const td = cell(formatSize(bytes))
        if (bytes != null) td.title = bytes.toLocaleString('zh-CN') + ' 字节'
      }
    }
    const details = cell(row.reasons.join(' · '))
    if (row.group !== undefined) {
      const button = node('button', 'group-link', '查看第 ' + (row.group + 1) + ' 组')
      button.onclick = () => {
        showGroup(row.group)
        $('location-panel').focus({preventScroll:true})
        $('location-panel').scrollIntoView({block:'center'})
      }
      details.append(' ', button)
    }
    return tr
  }
  function renderList() {
    const q = $('query').value.normalize('NFC').trim().toLowerCase()
    const selected = rows.filter(r => (!filter || r.keys.includes(filter)) && r.name.toLowerCase().includes(q))
    const pages = Math.max(1, Math.ceil(selected.length / pageSize))
    page = Math.min(pages - 1, Math.max(0, page))
    const start = page * pageSize
    const group = selected.slice(start, start + pageSize)
    $('rows').replaceChildren(...group.map(displayRow))
    if (!group.length) {
      const tr = node('tr')
      const td = node('td', 'empty', q ? '未找到匹配的文件名' : filter ? '没有此类文件'
        : comparing ? '两份回执均为空' : '目录和清单都为空')
      td.colSpan = 5
      tr.append(td)
      $('rows').append(tr)
    }
    $('range').textContent = (pages > 1 ? (start + 1) + '–' + (start + group.length) + ' / ' : '共 ') + selected.length + ' 条记录'
    $('page-actions').hidden = pages === 1
    $('page').textContent = (page + 1) + ' / ' + pages
    $('prev').disabled = page === 0
    $('next').disabled = page + 1 === pages
    $('filter').hidden = !filter
    if (filter) $('filter').replaceChildren(labels[filter], icon('x'))
    for (const button of $('metrics').children) button.setAttribute('aria-pressed', String(button.dataset.key === filter))
  }
  function select(key) {
    filter = key === filter ? '' : key
    page = 0
    renderList()
  }
  function locationSide(title, paths, all) {
    const side = node('div', 'location-side')
    const list = node('div')
    const next = node('button', 'plain', '下一页')
    const prev = node('button', 'plain', '上一页')
    const range = node('span')
    const nav = node('div', 'location-pages')
    nav.append(prev, range, next)
    nav.hidden = paths.length <= 8
    side.append(node('strong', '', title + ' · ' + paths.length), list, nav)
    let start = 0
    function render() {
      list.replaceChildren()
      for (const name of paths.slice(start, start + 8)) {
        const key = all.get(name).keys[0]
        const line = node('div', 'location-path')
        line.append(node('span', 'tag ' + key, auditLabels[key]), node('bdi', '', name))
        list.append(line)
      }
      range.textContent = (start + 1) + '–' + Math.min(start + 8, paths.length)
      prev.disabled = !start
      next.disabled = start + 8 >= paths.length
    }
    prev.onclick = () => { start -= 8; render() }
    next.onclick = () => { start += 8; render() }
    render()
    return side
  }
  function locations(data, all, scenario) {
    if (!data.missing.length && !data.damaged.length) return
    const {groups, unmatched, noDigest, incomplete} = data.locations
    locationReport = ReceiptLens.redactedLocations(data)
    const summary = [groups.length + ' 组同内容线索']
    for (const [names, reason] of [[unmatched, '未找到同内容的额外文件'],
      [noDigest, '无摘要，无法关联'], [incomplete, '读取不完整，无法排除其他位置']]) {
      if (names.length) summary.push(names.length + ' 项' + reason)
      for (const name of names) all.get(name).reasons.push(reason)
    }
    if (scenario === 'decoys') summary.push('两个潮汐文件同名同长，内容相差 1 字节。')
    $('location-summary').textContent = summary.join(' · ')
    $('location-panel').hidden = false
    $('location-nav').hidden = groups.length <= 1
    groups.forEach(({sources, extras}, i) => {
      for (const name of sources) all.get(name).group = i
      for (const name of extras) all.get(name).group = i
    })
    let current = 0
    showGroup = i => {
      const group = groups[i]
      current = i
      const ambiguous = group.sources.length > 1 || group.extras.length > 1
      const sides = node('div', 'location-sides')
      sides.append(locationSide('清单原路径', group.sources, all), locationSide('同内容的额外文件', group.extras, all))
      const note = ambiguous ? '多条路径对应相同内容，不能唯一配对。' : '可能改了名字、移动了位置，或另有一份副本。'
      const bytes = all.get(group.sources[0]).expected.toLocaleString('zh-CN')
      const evidence = node('p', 'location-evidence', '额外文件与清单一致 · ' + bytes + ' 字节 · 完整 SHA-256 相同')
      $('location-body').replaceChildren(sides, evidence, node('p', 'location-verdict', note +
        (group.incomplete ? ' 部分额外文件未能核对，可能还有其他候选。' : '')))
      $('location-page').textContent = (i + 1) + ' / ' + groups.length
      $('location-prev').disabled = i === 0
      $('location-next').disabled = i === groups.length - 1
    }
    $('location-prev').onclick = () => showGroup(current - 1)
    $('location-next').onclick = () => showGroup(current + 1)
    if (groups.length) showGroup(0)
  }
  function results(data, entries, demo, after, scenario) {
    report = ReceiptLens.redacted(data)
    const expected = new Map(entries.map(e => [e.name, e.bytes]))
    const all = new Map()
    for (const key of order) {
      for (const { name, bytes, reason } of data[key]) {
        if (!all.has(name)) all.set(name, {name, expected:expected.get(name), bytes, keys:[], reasons:[]})
        const row = all.get(name)
        row.keys.push(key)
        if (reason === '大小不符') row.reasons.push(reason + '，相差 ' + Math.abs(bytes - row.expected) + ' 字节')
        else row.reasons.push(reason)
      }
    }
    if (!demo || scenario) locations(data, all, scenario)
    rows = [...all.values()]
    const summary = '清单 ' + data.expected + ' 项 · 实有 ' + data.actual + ' 个文件'
    $('before').setAttribute('aria-pressed', String(!after))
    $('after').setAttribute('aria-pressed', String(!!after))
    const message = demo && after ? '整理后样本的 8 个文件均与清单一致。对比只切换合成样本，没有修改任何文件。'
      : playing ? '正在演示整理前的样本。留意两份缺失文件和大小相同、内容不同的潮位表。'
      : !demo && data.unverified.length ? '有项目待核查。请查看文件明细中的原因，未完成的记录不会计为通过。'
      : !demo && data.ok.some(x => !x.reason.includes('SHA-256')) ? '部分文件只核对了大小或修改时间，无法据此确认全部内容完整。' : ''
    $('context').classList.toggle('good', !!(demo && after))
    showTable(report.counts, summary, message, demo, scenario)
  }
  function showTable(counts, summary, message, demo, scenario) {
    $('metrics').replaceChildren()
    $('metrics').classList.toggle('six', counts.unverified > 0)
    for (const [key, label] of Object.entries(labels)) {
      if (key === 'unverified' && !counts[key]) continue
      const btn = node('button', 'metric ' + key)
      btn.dataset.key = key
      const symbol = node('span', 'symbol')
      symbol.append(icon(comparing ? pairIcons[key] : key))
      const value = node('span', 'value', label)
      value.append(node('strong', '', counts[key]))
      btn.append(symbol, value)
      btn.addEventListener('click', () => select(key))
      $('metrics').append(btn)
    }
    $('totals').textContent = summary
    $('query').value = ''
    select('')
    $('sample-tag').hidden = !demo
    $('demo').hidden = comparing || !demo || !!scenario
    $('location-demo').hidden = !scenario
    for (const button of $('location-demo').children)
      button.setAttribute('aria-pressed', String(button.dataset.case === scenario))
    $('pair-demo').hidden = !comparing || !demo
    $('reset').hidden = demo
    $('context').hidden = !message
    $('context').textContent = message
    $('live').textContent = summary + '。' + Object.keys(labels).map(k => labels[k] + ' ' + counts[k]).join('，')
    $('activity').hidden = true
    $('results').hidden = false
    $('results').classList.remove('reveal')
    if (demo) {
      void $('results').offsetWidth
      $('results').classList.add('reveal')
    }
  }

  // Never combine an import with a previous completed scan. Only a waiting pair can match.
  function startTask() {
    task?.abort()
    task = new AbortController()
    showError('')
    return task.signal
  }
  function clearResults() {
    rows = []
    report = undefined
    locationReport = showGroup = undefined
    $('location-panel').hidden = true
    $('location-body').replaceChildren()
    $('location-summary').textContent = $('location-page').textContent = ''
    $('location-prev').onclick = $('location-next').onclick = null
    $('query').value = ''
    $('rows').replaceChildren()
    $('results').hidden = true
    $('live').textContent = ''
  }
  function activity(title, note, busy = false) {
    $('activity').hidden = false
    $('activity-title').textContent = title
    $('activity-note').textContent = note
    $('progress').hidden = !busy
    $('progress').value = 0
    $('cancel').textContent = busy ? '取消体检' : '清空并返回示例'
  }
  async function readManifest(file) {
    if (!file.name.toLowerCase().endsWith('.json')) throw Error('请导入一份 JSON 清单。')
    if (file.size > 32 * 1024 * 1024) throw Error('清单超过 32 MiB，请分批检查。')
    let text
    try { text = await file.text() } catch { throw Error('无法读取清单，请重新选择。') }
    return {name: file.name.normalize('NFC'), text, entries: ReceiptLens.parseManifest(text)}
  }
  async function imported({manifest, directory}) {
    stopPlay()
    const signal = startTask()
    if (manifest && waiting?.directory) directory = waiting.directory
    let sheet = directory && waiting?.sheet
    waiting = null
    clearResults()
    activity('正在读取测试数据', '只在此页面处理', true)
    try {
      if (manifest) sheet = await readManifest(manifest)
      if (signal.aborted) return
      if (!directory) {
        waiting = {sheet}
        activity('清单已就绪 · 共 ' + sheet.entries.length + ' 项', '请点击「选择目录」配对。选好后才会判定文件是否缺失。')
        return
      }
      const reserved = ['manifest.json', '作品归档清单.json']
      if (!sheet) {
        const hits = directory.filter(f => reserved.includes(f.name))
        if (hits.length !== 1) {
          waiting = {directory}
          activity('目录已就绪 · ' + directory.length + ' 个文件', hits.length ?
            '根目录有多份清单，请拖入要核对的 JSON 清单。' : '请拖入对应的 JSON 清单，或点击「导入清单」。')
          return
        }
        sheet = await readManifest(hits[0].file)
      }
      if (signal.aborted) return
      const matches = directory.filter(row => row.name === sheet.name)
      if (matches.length > 1) throw Error('目录中有多份同名清单，请检查后重试。')
      if (matches.length) {
        const found = await readManifest(matches[0].file)
        // A transfer retains normalized fields only. Direct imports can compare the raw JSON.
        if (sheet.transferred ? JSON.stringify(found.entries) !== JSON.stringify(sheet.entries) : found.text !== sheet.text)
          throw Error('目录中的同名清单与导入内容不同，已暂停。请重新选择对应的目录和清单。')
      }
      if (signal.aborted) return
      const files = directory.filter(row => row.name !== sheet.name)
      activity('正在核对文件', '', true)
      const data = await ReceiptLens.audit(sheet.entries, files, { signal, onProgress({done,total}) {
        $('activity-note').textContent = '已读取 ' + done + ' / ' + total + ' 个文件'
        $('progress').max = Math.max(1, total)
        $('progress').value = done
      } })
      if (!signal.aborted) results(data, sheet.entries, false)
    } catch (error) {
      if (signal.aborted) return
      const hint = error.constructor === Error && /^[\u4e00-\u9fff]/.test(error.message) ? error.message : '无法核对所选数据，请检查后重试。'
      activity('体检未完成', hint)
    }
  }
  function stopPlay() {
    clearTimeout(playTimer)
    playing = false
    document.body.classList.remove('playing')
    $('play').replaceChildren(icon('play'), '播放对比')
  }
  async function sample(after, scenario) {
    const signal = startTask()
    waiting = null
    try {
      const {text, files} = await (scenario ? LocationSample(scenario) : ReceiptSample(after))
      if (signal.aborted) return
      const entries = ReceiptLens.parseManifest(text)
      const data = await ReceiptLens.audit(entries, files, {signal})
      if (!signal.aborted) results(data, entries, true, after, scenario)
    } catch {
      if (signal.aborted) return
      stopPlay()
      showError('示例未能加载，请用支持 Web Crypto 的新版浏览器打开完整目录中的 index.html。')
    }
  }
  function reset(after = false, scenario = location.hash === '#locations' ? 'single' : '') {
    stopPlay()
    clearResults()
    $('activity').hidden = true
    return sample(after, scenario)
  }

  // Only normalized entries are retained. Replacing one demo side discards both samples.
  const sides = ['left', 'right']
  const stages = ['full','single','cancelled']
  function clearProof() {
    proofRun?.abort()
    proofRun = proofReport = null
    $('proof').hidden = $('proof-line').hidden = $('export-proof').hidden = true
    $('proof-result').textContent = ''
    for (const id of ['complete-dir','partial-dir']) $(id).setAttribute('aria-pressed','false')
  }
  async function checkSampleDirectory(complete) {
    if (!pair?.parts || !pair.right) return
    proofRun?.abort()
    proofRun = new AbortController()
    const {signal} = proofRun
    proofReport = null
    $('proof-line').hidden = false
    $('proof-line').removeAttribute('data-verdict')
    $('export-proof').hidden = true
    $('proof-result').textContent = '正在按全选清单核对示例目录…'
    $('complete-dir').setAttribute('aria-pressed',String(complete))
    $('partial-dir').setAttribute('aria-pressed',String(!complete))
    try {
      const full = ReceiptLens.parseManifest(pair.parts.before)
      const checked = await ReceiptLens.audit(full, pair.parts.directory(complete), {signal})
      if (signal.aborted) return
      proofReport = ReceiptLens.redacted(checked)
      const missing = checked.missing.length
      const note = missing ? '未找到 ' + checked.missing.map(r => r.name).join('、') : '路径齐全'
      const details = checked.unverified.length || checked.damaged.length ? '有项目待核查。'
        : pair.legacy ? '旧版仅核对大小。' : '已找到的文件均通过摘要核对。'
      $('proof-line').dataset.verdict = checked.ok.length === full.length ? 'complete' : 'review'
      $('proof-result').replaceChildren(
        node('strong','', '目录体检 · 实有 ' + checked.actual + ' 项，缺失 ' + missing + ' 项'),
        node('span','',note + '。' + details)
      )
      $('export-proof').hidden = false
    } catch {
      if (!signal.aborted) $('proof-result').textContent = '示例目录未能核对，请重试。'
    }
  }
  $('complete-dir').onclick = () => checkSampleDirectory(true)
  $('partial-dir').onclick = () => checkSampleDirectory(false)
  $('audit-earlier').onclick = () => {
    if (!pair?.left?.entries || pair.demo || !pair.right?.entries) return
    forwarded = {name:pair.left.title, entries:pair.left.entries, transferred:true}
    location.hash = 'audit'
  }
  function comparisonHint(counts) {
    const oneSided = counts.beforeOnly || counts.afterOnly
    if (pair.parts) {
      const scope = oneSided ? 'P1、P3 只在全选清单里。单选 P2 时，回执只列 P2，无法判断另外两项是否还在。'
        : '两份清单都列出 3 个分 P。切到「只选 P2」观察记录范围的变化。'
      return scope + (pair.legacy ? ' 旧版没有摘要，同名同大小仍无法确认内容。' : '')
    }
    if (!pair.demo) {
      return oneSided ? '两份清单的记录范围不同。B 站分 P 选择或文件改名都可能造成差异，无法据此判断文件是否被删除。'
        : '这里只比较记录。缺少任一侧摘要时，大小相同仍无法确认内容一致。'
    }
    return pair.legacy ? '移除摘要后，潮位表和观测札记都变为「无法确认」。文件大小和修改时间相同也不能证明内容一致。'
      : '潮位表两次都是 956 B，只有 1 个字节不同。切到「旧版无摘要」看看还能确认什么。'
  }
  function renderPair() {
    clearProof()
    const ready = sides.every(k => pair[k]?.entries)
    const cancelled = pair.selection === 'cancelled'
    $('scenarios').hidden = !pair.demo
    $('part-range').hidden = !pair.parts
    for (const stage of stages) $(stage).setAttribute('aria-pressed',String(pair.selection === stage))
    $('swap').disabled = !ready
    for (const side of sides) {
      const source = pair[side]
      $('source-' + side).textContent = source?.entries
        ? source.title + ' · ' + source.entries.length + ' 项'
        : cancelled ? '已取消 · 无新回执' : source?.error ? '请重新选择' : source ? '读取中…' : '点击或拖入 JSON'
    }
    if (!ready) {
      clearResults()
      if (cancelled) {
        activity('归档中途取消，未生成后次回执','只有前次清单，无法对比。重新选择分 P 后可模拟重试。')
        $('cancel').textContent = '重试只选 P2'
        return
      }
      const invalid = sides.find(k => pair[k]?.error)
      const busy = sides.some(k => pair[k]?.loading)
      activity(invalid ? '回执未能读取' : busy ? '正在读取回执' : '还需一份回执',
        invalid ? pair[invalid].error : busy ? '仅在本页处理。' :
          '请在上方选择' + (pair.left ? '后' : '前') + '次回执。两份都就绪后才开始对比。')
      return
    }
    const data = ReceiptLens.compareCoverage(pair.left.entries, pair.right.entries)
    report = ReceiptLens.redactedComparison(data)
    rows = data.rows.map(({name, before, after, status, reason}) => ({
      name, sides: [before, after], keys: [status], reasons: [reason]
    }))
    $('with-hashes').setAttribute('aria-pressed', String(!pair.legacy))
    $('legacy').setAttribute('aria-pressed', String(!!pair.legacy))
    $('context').classList.remove('good')
    showTable(data.counts, '前次 ' + data.before + ' 项 · 后次 ' + data.after + ' 项', comparisonHint(data.counts), pair.demo)
    if (pair.parts || (!pair.demo && data.counts.beforeOnly)) {
      $('proof').hidden = false
      $('proof-buttons').hidden = !pair.parts
      $('audit-earlier').hidden = !!pair.parts
      $('proof-note').textContent = pair.parts ? '用同一份全选清单，分别核对两个合成目录。'
        : '前次有 ' + data.counts.beforeOnly + ' 项未在后次列出。点击后请另选对应目录。'
    }
  }
  async function pairSample(legacy = false, selection = 'single') {
    const parts = location.hash === '#parts'
    const reversed = !!pair?.demo && !!pair.parts === parts && selection !== 'cancelled' && pair.reversed
    const state = pair = {demo:true, legacy, reversed, selection:parts ? selection : null}
    clearProof()
    showError('')
    clearResults()
    $('activity').hidden = true
    try {
      if (parts) state.parts = ReceiptPartSample(selection, legacy)
      const {before, after} = state.parts || await ReceiptPairSample(legacy)
      if (pair !== state) return
      state[state.reversed ? 'right' : 'left'] = {title:parts ? '全选 3 P' : '写入中断', entries:ReceiptLens.parseManifest(before)}
      if (after !== null) state[state.reversed ? 'left' : 'right'] = {
        title:parts ? selection === 'full' ? '全选 3 P' : '只选 P2' : '重试结束',
        entries:ReceiptLens.parseManifest(after)
      }
      renderPair()
    } catch {
      if (pair === state) showError('无法加载示例，请检查示例文件是否完整。')
    }
  }
  async function chooseReceipt(side, file) {
    if (!file || !comparing) return
    showError('')
    if (pair.demo) pair = {demo:false}
    const slot = pair[side] = {loading:true}
    renderPair()
    try {
      const {entries, name} = await readManifest(file)
      if (pair?.[side] !== slot) return
      pair[side] = {title:name, entries}
    } catch (error) {
      if (pair?.[side] !== slot) return
      pair[side] = {error:error.constructor === Error ? error.message : '无法读取回执，请重试。'}
    }
    renderPair()
  }
  for (const side of sides) {
    const button = $('pick-' + side), input = $('file-' + side)
    button.onclick = () => input.click()
    input.onchange = () => {
      const [file] = input.files
      input.value = ''
      chooseReceipt(side, file)
    }
    button.ondragover = event => {
      if (isFileDrag(event)) button.classList.add('drag')
    }
    button.ondragleave = () => button.classList.remove('drag')
    button.ondrop = event => {
      event.preventDefault()
      event.stopPropagation()
      button.classList.remove('drag')
      const files = event.dataTransfer.files
      if (files.length === 1) chooseReceipt(side, files[0])
      else showError('请在每个卡片上拖入一份 JSON 回执。')
    }
  }
  $('swap').onclick = () => {
    const previous = pair.left
    pair.left = pair.right
    pair.right = previous
    pair.reversed = !pair.reversed
    renderPair()
  }
  $('legacy').onclick = () => pairSample(true,pair.selection)
  $('with-hashes').onclick = () => pairSample(false,pair.selection)
  for (const stage of stages) $(stage).onclick = () => pairSample(pair.legacy,stage)

  function mode() {
    task?.abort()
    clearProof()
    stopPlay()
    waiting = pair = null
    comparing = ['#compare','#parts'].includes(location.hash)
    const transfer = location.hash === '#audit' && forwarded
    forwarded = null
    const parts = location.hash === '#parts'
    $(parts ? 'parts-link' : 'coast').setAttribute('aria-current','page')
    $(parts ? 'coast' : 'parts-link').removeAttribute('aria-current')
    labels = comparing ? pairLabels : auditLabels
    $('drop').hidden = true
    $('source-left').textContent = $('source-right').textContent = ''
    document.body.classList.toggle('comparing', comparing)
    $('pair-hero').hidden = !comparing
    $('audit-hero').hidden = comparing
    const exercise = location.hash === '#locations'
    $('location-link').href = exercise ? '#audit' : '#locations'
    $('location-link').textContent = exercise ? '返回海岸示例' : '练习 · 文件换位置了？'
    $('audit-description').textContent = exercise ? '原路径找不到，看看同样的内容是否还在其他位置。'
      : '选择含清单的测试目录，或将 JSON 清单拖到这里。'
    $(comparing ? 'pair-mode' : 'audit-mode').setAttribute('aria-current','page')
    $(comparing ? 'audit-mode' : 'pair-mode').removeAttribute('aria-current')
    $('result-title').textContent = comparing ? '对比结果' : '体检结果'
    $('detail-title').textContent = comparing ? '回执明细' : '文件明细'
    $('export').replaceChildren(icon('download'), comparing ? '导出脱敏对比报告' : '导出脱敏报告')
    $('column-left').textContent = comparing ? '前次回执' : '清单大小'
    $('column-right').textContent = comparing ? '后次回执' : '实际大小'
    document.title = 'Receipt Lens · ' + (comparing ? '回执对比' : '归档体检')
    if (transfer) {
      clearResults()
      showError('')
      waiting = {sheet:transfer}
      activity('前次清单已就绪 · 共 ' + transfer.entries.length + ' 项','请选择要核对的目录。将按前次完整清单检查目录中的文件。')
      return
    }
    return comparing ? pairSample() : reset()
  }
  $('play').onclick = async () => {
    if (playing) {
      stopPlay()
      $('context').hidden = true
      return
    }
    playing = true
    document.body.classList.add('playing')
    $('play').replaceChildren(icon('pause'), '停止对比')
    await sample(false)
    if (playing) playTimer = setTimeout(() => {
      stopPlay()
      sample(true)
    }, 3400)
  }
  $('before').onclick = () => reset(false)
  $('after').onclick = () => reset(true)
  for (const button of $('location-demo').children) button.onclick = () => reset(false, button.dataset.case)
  $('reset').onclick = $('cancel').onclick = () => comparing ? pairSample(!!pair?.legacy) : reset()
  $('filter').onclick = () => select('')
  $('query').oninput = () => { page = 0; renderList() }
  $('prev').onclick = () => { page--; renderList() }
  $('next').onclick = () => { page++; renderList() }
  $('pick').onclick = () => $('directory').click()
  $('load').onclick = () => $('manifest').click()
  $('manifest').onchange = event => {
    const [manifest] = event.target.files
    event.target.value = ''
    if (manifest) imported({manifest})
  }
  $('directory').onchange = event => {
    const directory = Array.from(event.target.files, file => {
      const relative = file.webkitRelativePath || file.name
      return { name:relative.slice(relative.indexOf('/') + 1).normalize('NFC'), file }
    })
    event.target.value = ''
    if (!directory.length) {
      showError('没有收到目录中的文件，请重新选择。尚未核对新目录。')
      return
    }
    imported({directory})
  }
  function isFileDrag(e) { return e.dataTransfer.types.includes('Files') }
  window.addEventListener('dragover', event => {
    event.preventDefault()
    if (!comparing && isFileDrag(event)) $('drop').hidden = false
  })
  window.addEventListener('dragleave', event => { if (!event.relatedTarget) $('drop').hidden = true })
  window.addEventListener('drop', event => {
    event.preventDefault()
    $('drop').hidden = true
    if (!isFileDrag(event)) return
    if (comparing) return showError('请把清单拖到「前次回执」或「后次回执」卡片。')
    const files = event.dataTransfer.files
    if (files.length !== 1) return showError('一次请拖入一份 JSON 清单。选择目录请使用上方按钮。')
    imported({manifest: files[0]})
  })
  $('help').onclick = () => $('guide').showModal()
  $('close').onclick = () => $('guide').close()
  function download(data) {
    if (!data) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'}))
    const a = node('a')
    a.href = url
    a.download = data.kind === 'receipt-comparison' ? 'receipt-lens-report-comparison.json'
      : data.kind === 'location-review' ? 'receipt-lens-locations.json' : 'receipt-lens-report.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  $('export').onclick = () => download(report)
  $('export-locations').onclick = () => download(locationReport)
  $('export-proof').onclick = () => download(proofReport)
  window.addEventListener('hashchange', mode)
  mode()
})()
