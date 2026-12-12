'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const engine = require('./engine.js')
const generate = require('./ack-log.cjs')

const cli = () => execFileSync(process.execPath, [require.resolve('./ack-log.cjs')], { encoding: 'utf8' })
const expected = fixed => engine.run('timeout', fixed).events.map(e => ({
  time: e.time, id: e.id, kind: e.kind
}))

test('命令行两次运行逐字节一致，并与导出的生成函数一致', () => {
  const output = cli()
  assert.equal(output, cli())
  assert.equal(output, generate())
})

test('独立脚本无需引擎或浏览器，保留两侧每条事件和同秒内顺序', () => {
  const scope = {}
  vm.runInNewContext(cli(), scope)
  const data = JSON.parse(JSON.stringify(scope.AckTrace))
  assert.deepEqual(data, { scenario: 'timeout', before: expected(false), after: expected(true) })
  for (const side of [data.before, data.after]) {
    assert.equal(side.length, 8)
    assert.equal(side.filter(e => e.kind === 'start').length, 2)
  }
  assert.equal(data.before.filter(e => e.kind === 'apply').length, 2)
  assert.equal(data.after.filter(e => e.kind === 'apply').length, 1)
  assert.equal(data.after.filter(e => e.kind === 'dedup').length, 1)
})

test('CommonJS 独立加载导出同一个数据对象', () => {
  const scope = { module: { exports: {} } }
  vm.runInNewContext(generate(), scope)
  assert.ok(scope.AckTrace)
  assert.equal(scope.module.exports, scope.AckTrace)
})

test('说明中的两列日志与引擎逐行一致', () => {
  const text = readFileSync(require.resolve('./README.md'), 'utf8')
  const line = e => [e.time, e.id, e.kind].join(' ')
  const after = expected(true)
  const rows = expected(false).map((e, i) => '| ' + line(e) + ' | ' + line(after[i]) + ' |')
  assert.ok(text.includes(rows.join('\n')))
})
