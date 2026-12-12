'use strict'

// 只用固定题库、手动时钟和内存中的界面替身，不写入或下载任何文件。
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const Replay = require('./session.js')
const bank = require('./questions.js')

const tracks = ['auto', 'qa', 'ui']
const budgets = [120, 180, 300]
const languages = ['zh', 'en']

function trial() {
  let ms = 0
  return { session: Replay.create(() => ms), tick: delta => { ms += delta } }
}

test('三方向各有基础、进阶、挑战三题，独立预算为 2 + 3 + 5 分钟', () => {
  assert.deepEqual(Replay.roles, tracks)
  assert.deepEqual(Object.keys(bank).sort(), tracks)
  assert.deepEqual(Replay.grades.zh, ['基础', '进阶', '挑战'])
  assert.deepEqual(Replay.grades.en, ['Core', 'Intermediate', 'Challenge'])
  assert.deepEqual(Replay.seconds, budgets)
  assert.equal(Replay.seconds.reduce((a, b) => a + b), 600)
  assert.deepEqual([0, 9, 60, 125, 600].map(Replay.clock), ['00:00', '00:09', '01:00', '02:05', '10:00'])
})

test('九题均有唯一编号和两种语言，情境、追问、三项自查、两版示范与证据边界齐全', () => {
  const ids = new Set()
  for (const role of tracks) {
    assert.equal(bank[role].length, 3)
    bank[role].forEach(({ id, zh, en }, i) => {
      assert.equal(id, role[0].toUpperCase() + (i + 1))
      ids.add(id)
      for (const key of ['title', 'ask', 'fixture', 'follow', 'before', 'after', 'limit']) {
        assert.match(zh[key], /\p{Script=Han}/u)
        assert.match(en[key], /[a-z]/i)
        assert.doesNotMatch(en[key], /\p{Script=Han}/u)
      }
      for (const q of [zh, en]) {
        assert.equal(q.checks.length, 3)
        assert.equal(new Set(q.checks).size, 3)
        assert.ok(q.checks.every(item => item.trim().length > 0))
        assert.notEqual(q.before.trim(), q.after.trim())
      }
    })
  }
  assert.equal(ids.size, 9)
})

test('暂停保留不足一秒的余量，暂停期间不计时，重复读取不多算', () => {
  const { session: s, tick } = trial()
  const initial = s.read()
  assert.equal(initial.role, 'auto')
  assert.equal(initial.index, 0)
  assert.equal(initial.left, 120)
  assert.equal(initial.running, false)
  s.toggle()
  tick(999)
  assert.equal(s.read().current.used, 0)
  assert.equal(s.read().current.elapsed, 999)
  s.toggle()
  tick(50000)
  assert.equal(s.read().current.elapsed, 999)
  s.toggle()
  tick(1)
  assert.equal(s.read().left, 119)
  assert.equal(s.read().current.used, 1)
  s.pause()
  assert.equal(s.read().running, false)
})

test('每题按各自限时停止，跨过截止时间也不溢出、不自动切题，重练才能重新计时', () => {
  const { session: s, tick } = trial()
  budgets.forEach((seconds, i) => {
    s.select('ui', i)
    s.toggle()
    tick(seconds * 1000 - 1)
    assert.equal(s.read().left, 1)
    tick(i === 0 ? 1 : 90000)
    const end = s.read()
    assert.equal(end.index, i)
    assert.equal(end.left, 0)
    assert.equal(end.current.elapsed, seconds * 1000)
    assert.equal(end.running, false)
    assert.equal(end.current.reviewed, false)
    s.toggle()
    assert.deepEqual(s.read(), end)
    s.reset()
    assert.equal(s.read().left, seconds)
    s.toggle()
    assert.equal(s.read().running, true)
    s.pause()
  })
})

test('切题先结算用时再暂停，九份记录互不覆盖，重练只清当前题', () => {
  const { session: s, tick } = trial()
  for (const [r, role] of tracks.entries()) {
    for (let i = 0; i < 3; i++) {
      s.select(role, i)
      assert.equal(s.read().running, false)
      assert.deepEqual(s.read().current.checks, [false, false, false])
      s.mark(r, true)
      s.reveal()
      s.toggle()
      tick((r * 3 + i + 1) * 1000)
    }
  }
  s.select('qa', 1)
  s.review()
  s.reset()
  for (const [r, role] of tracks.entries()) {
    for (let i = 0; i < 3; i++) {
      s.select(role, i)
      const row = s.read().current
      const cleared = role === 'qa' && i === 1
      assert.equal(row.used, cleared ? 0 : r * 3 + i + 1)
      assert.equal(row.seen, !cleared)
      assert.equal(row.reviewed, false)
      assert.deepEqual(row.checks, [0, 1, 2].map(j => !cleared && j === r))
    }
  }
})

test('确认暂停计时，修改勾选须重新确认，读出的数组与新会话均独立', () => {
  const { session: s, tick } = trial()
  s.toggle()
  tick(2400)
  s.mark(0, true)
  s.review()
  tick(7000)
  assert.equal(s.read().current.elapsed, 2400)
  assert.equal(s.read().running, false)
  assert.equal(s.read().current.reviewed, true)
  s.mark(2, true)
  assert.equal(s.read().current.reviewed, false)
  const snapshot = s.read()
  snapshot.current.checks[0] = false
  snapshot.rows[1].seen = true
  assert.deepEqual(s.read().current.checks, [true, false, true])
  assert.equal(s.read().rows[1].seen, false)
  assert.deepEqual(trial().session.read().current.checks, [false, false, false])
})

test('拒绝未知方向、非法题号和越界自查项，保留原来的运行状态', () => {
  const { session: s } = trial()
  s.toggle()
  const before = s.read()
  for (const args of [['missing', 0], ['qa', -1], ['ui', 3], ['ui', 1.5], ['qa', '0']]) {
    assert.throws(() => s.select(...args), RangeError)
  }
  for (const i of [-1, 3, 0.5, '0']) assert.throws(() => s.mark(i, true), RangeError)
  assert.deepEqual(s.read(), before)
})

for (const lang of languages) {
  test(lang + ' 复盘仅含当前方向，逐题匹配两版示范、自查、用时和下一轮建议', () => {
    const { session: s, tick } = trial()
    const zh = lang === 'zh'
    for (const [r, role] of tracks.entries()) {
      s.select(role, 0)
      s.toggle()
      tick(12999)
      s.mark(0, true)
      s.reveal()
      s.review()
      s.select(role, 1)
      for (let j = 0; j < 3; j++) s.mark(j, true)
      s.review()
      s.select(role, 2)
      s.mark(1, true) // 尚未确认，不计为已复盘。
      const state = s.read()
      const text = Replay.report(state, bank, lang)
      assert.deepEqual(s.read(), state)
      assert.ok(text.startsWith('# Interview Replay · ' + Replay.names[lang][r]))
      assert.ok(text.includes(zh ? '手动自查' : 'self-reported'))
      assert.ok(text.includes(zh ? '固定示范' : 'scripted'))
      const sections = text.split('\n## ').slice(1)
      assert.equal(sections.length, 3)
      sections.forEach((section, i) => {
        const q = bank[role][i][lang]
        assert.ok(section.startsWith(Replay.grades[lang][i] + ' · ' + q.title))
        for (const value of [q.ask, q.follow, q.before, q.after, q.limit, '~~~\n' + q.fixture + '\n~~~']) {
          assert.ok(section.includes(value), role + '/' + i)
        }
        assert.ok(section.indexOf(q.before) < section.indexOf(q.after))
        const expected = ['x  ', 'xxx', ' x '][i]
        q.checks.forEach((check, j) => assert.ok(section.includes('- [' + expected[j] + '] ' + check)))
        const duration = ['00:12 / 02:00', '00:00 / 03:00', '00:00 / 05:00'][i]
        const review = i === 2 ? (zh ? '待确认' : 'Open') : (zh ? '已确认' : 'Reviewed')
        const example = i === 0 ? (zh ? '已展开示范' : 'Example opened') : (zh ? '未展开示范' : 'Example unopened')
        assert.ok(section.includes([review, duration, example].join(' · ')))
        const advice = [q.checks[1], zh ? '改变一个输入' : 'Change one input',
          zh ? '先作答并确认自评' : 'Answer and confirm your review'][i]
        assert.ok(section.includes((zh ? '**下一轮** ' : '**Next round** ') + advice))
      })
      for (const other of tracks.filter(t => t !== role)) {
        for (const question of bank[other]) assert.ok(!text.includes(question[lang].ask))
      }
    }
  })
}

// 只模拟 app.js 使用的事件与计时接口，不能检验真实排版或浏览器下载。
function app(reduceMotion = false) {
  const nodes = new Map()
  const timers = new Map()
  let ms = 0, seq = 0, blob, filename, revoked
  const node = () => ({
    children: [], style: { setProperty() {} },
    append(...items) { this.children.push(...items) },
    replaceChildren() { this.children = [] },
    setAttribute(key, value) { this[key] = value },
    click() { filename = this.download }
  })
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, node())
    return nodes.get(id)
  }
  const document = {
    documentElement: {}, querySelector: get, querySelectorAll: () => [],
    createElement: node, addEventListener(name, fn) { this[name] = fn }
  }
  const scope = vm.createContext({
    document, window: { scrollTo() {} }, performance: { now: () => ms },
    matchMedia: () => ({ matches: reduceMotion }),
    Blob, URL: {
      createObjectURL(value) { blob = value; return 'blob:sample' },
      revokeObjectURL(value) { revoked = value }
    },
    setTimeout(fn, delay) { timers.set(++seq, { at: ms + delay, fn }); return seq },
    clearTimeout(key) { timers.delete(key) },
    setInterval() {} // 只检查交互触发的计时刷新。
  })
  for (const file of ['./session.js', './questions.js', './app.js']) {
    vm.runInContext(readFileSync(require.resolve(file), 'utf8'), scope, { filename: file })
  }
  function tick(delta) {
    ms += delta
    for (const [key, job] of timers) {
      if (job.at <= ms) { timers.delete(key); job.fn() }
    }
  }
  return { get, tick, document, click: id => get('#' + id).onclick(),
    download: () => ({ blob, filename, revoked }) }
}

test('初答和改答来自同一题，播放暂停计时，切换语言保留进度，切题取消旧回调', () => {
  const { click, tick, get, document } = app()
  click('toggle')
  tick(1500)
  click('play')
  assert.equal(get('#time').textContent, '01:59')
  assert.equal(get('#pair').hidden, false)
  assert.equal(get('#revision').hidden, true)
  assert.equal(get('#before').textContent, bank.auto[0].zh.before)
  tick(2199)
  assert.equal(get('#revision').hidden, true)
  click('language')
  assert.equal(document.documentElement.lang, 'en')
  assert.equal(get('#before').textContent, bank.auto[0].en.before)
  tick(1)
  assert.equal(get('#revision').hidden, false)
  assert.equal(get('#after').textContent, bank.auto[0].en.after)
  assert.equal(get('#limit').textContent, bank.auto[0].en.limit)
  click('play')
  assert.equal(get('#revision').hidden, true)
  click('next')
  tick(3000)
  assert.equal(get('#pair').hidden, true)
  assert.equal(get('#revision').hidden, true)
  assert.equal(get('#topic').textContent, bank.auto[1].en.title)
  assert.equal(get('#time').textContent, '03:00')
  get('#steps').children[0].onclick()
  assert.equal(get('#time').textContent, '01:59')
})

test('立即查看、重练、偏好减少动画和页面隐藏均走独立分支', () => {
  const a = app()
  a.click('play')
  a.click('play')
  assert.equal(a.get('#revision').hidden, false)
  a.click('reset')
  assert.equal(a.get('#pair').hidden, true)
  const b = app(true)
  b.click('toggle')
  b.tick(3000)
  b.document.hidden = true
  b.document.visibilitychange()
  b.tick(7000)
  b.click('play')
  assert.equal(b.get('#time').textContent, '01:57')
  assert.equal(b.get('#pair').hidden, false)
  assert.equal(b.get('#revision').hidden, false)
})

test('末题导出按钮暂停计时，生成选定方向与语言的 Markdown，并释放临时地址', async () => {
  const { click, tick, get, download } = app(true)
  get('#roles').children[2].onclick()
  click('language')
  click('next')
  click('next')
  assert.equal(get('#topic').textContent, bank.ui[2].en.title)
  click('play')
  const check = get('#list').children[0].children[0]
  check.checked = true
  check.onchange()
  click('confirm')
  click('toggle')
  tick(4001)
  click('next')
  const { filename, blob } = download()
  assert.equal(filename, 'replay-ui-en.md')
  assert.equal(blob.type, 'text/markdown;charset=utf-8')
  const text = await blob.text()
  assert.ok(text.includes('Reviewed · 00:04 / 05:00 · Example opened'))
  assert.ok(text.includes('- [x] ' + bank.ui[2].en.checks[0]))
  assert.ok(!text.includes(bank.qa[0].en.ask))
  tick(3000)
  assert.equal(download().revoked, 'blob:sample')
  click('export')
  assert.equal(await download().blob.text(), text)
})
