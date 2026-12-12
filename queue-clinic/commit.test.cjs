'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, existsSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')
const { run, compare } = require('./commit.js')

const policies = ['early', 'late', 'atomic']
const faults = ['between', 'beforeAck', 'none']
const state = e => [e.writes, e.marked, e.staged, e.acked]
const at = (trace, kind) => trace.find(e => e.kind === kind)

test('早记中断 · 标记存在，业务缺失，重投误跳过后仍确认', () => {
  const log = run('early')
  assert.equal(log.map(e => e.kind).join(' '), 'receive miss mark crash timeout retry hit skip ack')
  assert.deepEqual(state(at(log, 'crash')), [[], true, false, false])
  assert.deepEqual(state(log.at(-1)), [[], true, false, true])
})

test('晚记中断 · W1 留下但标记缺失，重投产生第二次独立提交 W2', () => {
  const log = run('late')
  assert.equal(log.map(e => e.kind).join(' '), 'receive miss write crash timeout retry miss write mark ack')
  assert.deepEqual(state(at(log, 'crash')), [['W1'], false, false, false])
  assert.deepEqual(state(at(log, 'retry')), [['W1'], false, false, false])
  assert.deepEqual(state(log[7]), [['W1', 'W2'], false, false, false])
  assert.deepEqual(state(log.at(-1)), [['W1', 'W2'], true, false, true])
})

test('原子中断 · 暂存被丢弃，重投时业务与标记同时可见，确认单独发生', () => {
  const log = run('atomic')
  assert.equal(log.map(e => e.kind).join(' '), 'receive miss stage crash timeout retry miss stage commit ack')
  assert.deepEqual(state(log[2]), [[], false, true, false])
  assert.deepEqual(state(at(log, 'crash')), [[], false, false, false])
  assert.deepEqual(state(at(log, 'commit')), [['W1'], true, false, false])
  assert.deepEqual(state(log.at(-1)), [['W1'], true, false, true])
})

test('第二步完成但未确认就中断 · 三组都保留一次提交并在重投时命中', () => {
  for (const p of policies) {
    const log = run(p, 'beforeAck')
    assert.deepEqual(state(at(log, 'crash')), [['W1'], true, false, false])
    assert.equal(log.slice(-5).map(e => e.kind).join(' '), 'timeout retry hit skip ack')
    assert.deepEqual(state(log.at(-1)), [['W1'], true, false, true])
  }
})

test('不中断 · 三种顺序都只收取一次，确认前均有一笔业务和一份标记', () => {
  const pairs = ['mark write', 'write mark', 'stage commit']
  for (const [i, p] of policies.entries()) {
    const log = run(p, 'none')
    assert.equal(log.map(e => e.kind).join(' '), 'receive miss ' + pairs[i] + ' ack')
    assert.deepEqual(state(log.at(-2)), [['W1'], true, false, false])
    assert.deepEqual(state(log.at(-1)), [['W1'], true, false, true])
  }
})

for (const f of faults) {
  test(f + ' · 逐事件独立重算三种可见状态和投递次数', () => {
    for (const p of policies) {
      let attempt = 0, marks = 0, acks = 0, crashes = 0, staged = false
      const writes = []
      for (const e of run(p, f)) {
        assert.equal(e.id, 'M1')
        assert.equal(e.policy, p)
        assert.equal(acks, 0)
        if (e.kind === 'receive' || e.kind === 'retry') attempt++
        if (e.kind === 'stage') staged = true
        if (e.kind === 'commit') assert(staged)
        if (e.kind === 'crash') crashes++
        if (e.kind === 'crash' || e.kind === 'commit') staged = false
        if (e.kind === 'write' || e.kind === 'commit') writes.push('W' + (writes.length + 1))
        if (e.kind === 'mark' || e.kind === 'commit') marks++
        if (e.kind === 'ack') acks++
        assert.equal(e.attempt, attempt)
        assert.deepEqual(state(e), [writes, marks === 1, staged, acks === 1])
        if (p === 'atomic') assert.equal(Number(e.marked), writes.length)
      }
      assert.deepEqual([marks, acks, crashes, attempt], f === 'none' ? [1,1,0,1] : [1,1,1,2])
    }
  })

  test(f + ' · 按阶段对齐，去掉等待格即可还原各侧原始事件', () => {
    const frames = compare(f)
    assert.equal(frames.length, f === 'none' ? 5 : 10)
    for (const [i, p] of policies.entries()) {
      const raw = []
      for (const frame of frames) {
        const { held, ...event } = frame.lanes[i]
        if (held) {
          assert.deepEqual([f, p, frame.attempt, frame.phase], ['between', 'early', 2, 'second'])
          assert.deepEqual(event, raw.at(-1))
        } else {
          assert.equal(event.phase, frame.phase)
          assert.equal(event.attempt, frame.attempt)
          raw.push(event)
        }
      }
      assert.deepEqual(raw, run(p, f))
    }
  })
}

test('非法配置明确失败，调用和帧之间不复用可修改的写入列表', () => {
  assert.throws(() => run('unknown'), RangeError)
  assert.throws(() => run('late', true), RangeError)
  assert.throws(() => compare('invalid'), RangeError)
  const log = run('late')
  log[2].writes.push('edit')
  assert.deepEqual(log[3].writes, ['W1'])
  assert.deepEqual(run('late')[2].writes, ['W1'])
  const frames = compare()
  frames[7].lanes[0].writes.push('edit')
  assert.deepEqual(frames[8].lanes[0].writes, [])
  assert.deepEqual(compare(), compare('between'))
})

test('浏览器脚本独立运行，与 CommonJS 的九组事件及对照帧一致', () => {
  const scope = {}
  vm.runInNewContext(readFileSync(join(__dirname, 'commit.js'), 'utf8'), scope)
  for (const f of faults) {
    for (const p of policies) assert.equal(JSON.stringify(scope.CommitLab.run(p, f)), JSON.stringify(run(p, f)))
    assert.equal(JSON.stringify(scope.CommitLab.compare(f)), JSON.stringify(compare(f)))
  }
})

test('入口与实验页资源在同一目录，练习不外联、不录音、不保存预测', () => {
  const read = file => readFileSync(join(__dirname, file), 'utf8')
  assert.match(read('index.html'), /href="commit.html"/)
  const html = read('commit.html')
  assert.match(html, /connect-src 'none'/)
  for (const [, link] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    assert.match(link, /^[\w.-]+$/)
    assert(existsSync(join(__dirname, link)))
  }
  const runtime = html + read('commit-page.js') + read('commit.js') + read('commit.css')
  assert.doesNotMatch(runtime, /https?:|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|getUserMedia|MediaRecorder|@import|url\(/i)
})
