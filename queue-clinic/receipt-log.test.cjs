'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const vm = require('node:vm')
const engine = require('./engine.js')
const generate = require('./receipt-log.cjs')

const cli = () => execFileSync(process.execPath, [require.resolve('./receipt-log.cjs')], { encoding: 'utf8' })

function snapshot() {
  const scope = {}
  vm.runInNewContext(generate(), scope)
  return JSON.parse(JSON.stringify(scope.ReceiptTrace))
}

test('两次命令输出与生成函数逐字节相同，脚本注明回执由模拟事件合成', () => {
  const source = cli()
  assert.equal(source, cli())
  assert.equal(source, generate())
  assert.match(source, /receipt-log\.cjs from engine\.js/)
  assert.match(source, /synthesized for apply events/)
})

test('输出可独立作为传统脚本和 CommonJS 使用，两个入口数据相同', () => {
  const scope = { module: { exports: {} } }
  vm.runInNewContext(generate(), scope)
  assert.equal(scope.module.exports, scope.ReceiptTrace)
  assert.deepEqual(JSON.parse(JSON.stringify(scope.module.exports)), snapshot())
})

test('预期值来自四个 ASCII 字节，三条回执包含相同小写 SHA-256 摘要', () => {
  const { expected, before, after } = snapshot()
  const sha256 = createHash('sha256').update('ABCD', 'ascii').digest('hex')
  assert.equal(sha256, 'e12e115acf4552b2568b55e93cbd39394c4ef81c82447fafc997882a02d23677')
  assert.deepEqual(expected, { size: 4, sha256 })
  const receipts = [...before, ...after].filter(e => e.receipt).map(e => e.receipt)
  assert.equal(receipts.length, 3)
  for (const { ref, ...fields } of receipts) assert.deepEqual(fields, expected)
})

for (const [side, fixed, writes, ack] of [
  ['before', false, [[1, 'W1'], [4, 'W2']], 5],
  ['after', true, [[1, 'W1']], 7]
]) {
  test(side + ' 八个事件逐条与引擎一致，仅 apply 附带回执', () => {
    const data = snapshot()
    assert.deepEqual(Object.keys(data).sort(), ['after', 'before', 'expected', 'scenario'])
    assert.equal(data.scenario, 'timeout')
    const events = data[side]
    const original = engine.run('timeout', fixed).events
    assert.equal(events.length, 8)
    assert.equal(events.length, original.length)
    events.forEach((event, i) => {
      const { time, id, kind } = original[i]
      const { receipt, ...fields } = event
      assert.deepEqual(fields, { time, id, kind })
      assert.equal(Object.hasOwn(event, 'receipt'), kind === 'apply')
    })
  })

  test(side + ' 核对业务提交时间、分侧编号和队列确认时间', () => {
    const events = snapshot()[side]
    assert.deepEqual(events.filter(e => e.receipt).map(e => [e.time, e.receipt.ref]), writes)
    assert.deepEqual(events.filter(e => e.kind === 'ack').map(e => e.time), [ack])
    assert.equal(events.filter(e => e.kind === 'start').length, 2)
    assert.equal(events.filter(e => e.kind === 'retry').length, 1)
  })
}
