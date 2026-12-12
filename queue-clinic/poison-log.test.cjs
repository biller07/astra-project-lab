'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const engine = require('./engine.js')
const generate = require('./poison-log.cjs')

const cli = () => execFileSync(process.execPath, [require.resolve('./poison-log.cjs')], { encoding: 'utf8' })
const expected = fixed => engine.run('poison', fixed).events.map(e => ({
  time: e.time, id: e.id, kind: e.kind
}))
const times = (events, kind) => events.filter(e => e.kind === kind).map(e => e.time)

function snapshot() {
  const scope = {}
  vm.runInNewContext(generate(), scope)
  return JSON.parse(JSON.stringify(scope.PoisonTrace))
}

test('重复执行命令与直接调用生成器得到相同脚本文本', () => {
  const output = cli()
  assert.equal(output, cli())
  assert.equal(output, generate())
})

test('传统脚本可独立加载，两组事件与引擎按原序逐项一致', () => {
  const data = snapshot()
  assert.equal(data.before.length, 30)
  assert.equal(data.after.length, 10)
  assert.deepEqual(data, { scenario: 'poison', horizon: 10, before: expected(false), after: expected(true) })
})

test('生成脚本可独立用 CommonJS 导出，无需运行时依赖', () => {
  const scope = { module: { exports: {} } }
  vm.runInNewContext(generate(), scope)
  assert.ok(scope.PoisonTrace)
  assert.equal(scope.module.exports, scope.PoisonTrace)
})

test('首次尝试不计作重试，退避分别等待 2 秒、4 秒', () => {
  const { before, after } = snapshot()
  assert.equal(times(before, 'start').length, 10)
  assert.equal(times(before, 'retry').length, 9)
  assert.deepEqual(times(after, 'start'), [0, 3, 8])
  assert.deepEqual(times(after, 'retry'), [3, 8])
  assert.deepEqual(times(after, 'fail'), [1, 4, 9])
})

test('第 9 秒先失败再隔离，死信只计一次且没有后续重试', () => {
  const { after } = snapshot()
  assert.deepEqual(after.slice(-2), [
    { time: 9, id: 'M1', kind: 'fail' },
    { time: 9, id: 'M1', kind: 'dead' }
  ])
  assert.deepEqual(times(after, 'dead'), [9])
  assert.deepEqual(engine.run('poison', true).events.slice(-2).map(e => e.stats.dead), [0, 1])
})

test('第 10 秒仅结算最后一次失败，观察结束时原策略仍待重试', () => {
  const { before, horizon } = snapshot()
  assert.deepEqual(before.filter(e => e.time >= horizon), [{ time: 10, id: 'M1', kind: 'fail' }])
  assert.equal(times(before, 'fail').length, 10)
  assert.deepEqual(times(before, 'dead'), [])
  assert.match(engine.run('poison', false).events.at(-1).detail, /待重试/)
})

test('演示片段分别对应原策略最后四条和修正后全部事件', () => {
  const text = readFileSync(require.resolve('./README.md'), 'utf8')
  for (const events of [expected(false).slice(-4), expected(true)]) {
    const lines = events.map(e => [e.time, e.id, e.kind].join(' ')).join('\n')
    assert.ok(text.includes('\n' + lines + '\n'))
  }
})

test('快照按界面时间线对齐，第 27、28 步同秒分开，第 30 步到观察边界', () => {
  const align = require('./timeline.js')
  const { before, after } = snapshot()
  const frames = align({ events: before }, { events: after })
  assert.equal(frames.length, 30)
  assert.deepEqual(frames.slice(26).map(f => [f.time, ...f.events.map(e => e.kind)]), [
    [9, 'fail', 'fail'], [9, 'retry', 'dead'], [9, 'start', 'dead'], [10, 'fail', 'dead']
  ])
})
