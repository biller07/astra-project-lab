'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { run } = require('./engine.js')

const cases = [
  // 场景、是否修正、开始、超时、重投、死信、写入、重复写入、跳过
  ['timeout',   false,  2, 1, 1, 0, 2, 1, 0],
  ['timeout',   true,   2, 1, 1, 0, 1, 0, 1],
  ['poison',    false, 10, 0, 9, 0, 0, 0, 0],
  ['poison',    true,   3, 0, 2, 1, 0, 0, 0],
  ['duplicate', false,  2, 0, 0, 0, 2, 1, 0],
  ['duplicate', true,   2, 0, 0, 0, 1, 0, 1]
]

for (const [scenario, fixed, attempts, timeouts, retries, dead, applied, duplicates, skipped] of cases) {
  test(scenario + (fixed ? ' 修正后' : ' 修正前') + ' 的累计快照与重放', () => {
    const result = run(scenario, fixed)
    const { events, stats } = result
    assert.deepEqual(stats, { attempts, timeouts, retries, dead, applied, duplicates, skipped })
    assert.deepEqual(stats, events.at(-1).stats)
    assert.deepEqual(result, run(scenario, fixed))

    const count = { attempts: 0, timeouts: 0, retries: 0, dead: 0, applied: 0, duplicates: 0, skipped: 0 }
    const keys = { start: 'attempts', timeout: 'timeouts', retry: 'retries',
      dead: 'dead', apply: 'applied', dedup: 'skipped' }
    const writes = new Set()
    const snapshots = new Set([stats])
    let lastTime = 0
    for (const e of events) {
      assert.equal(e.id, 'M1')
      assert.ok(e.title.trim() && e.detail.trim())
      assert.ok(Number.isInteger(e.time) && e.time >= lastTime && e.time <= 10)
      lastTime = e.time
      assert.ok(!snapshots.has(e.stats))
      snapshots.add(e.stats)
      if (Object.hasOwn(keys, e.kind)) count[keys[e.kind]]++
      if (e.kind === 'apply') {
        if (writes.has(e.id)) count.duplicates++
        writes.add(e.id)
      }
      assert.deepEqual(e.stats, count)
    }
  })
}

function timeline(scenario, fixed) {
  return run(scenario, fixed).events.map(e => e.time + '/' + e.kind).join(' ')
}

test('确认丢失时，第一次写入早于超时，修正后延迟重试并确认', () => {
  const prefix = '0/enqueue 0/start 1/apply 3/timeout '
  assert.equal(timeline('timeout', false), prefix + '3/retry 3/start 4/apply 5/ack')
  assert.equal(timeline('timeout', true), prefix + '5/retry 5/start 6/dedup 7/ack')
})

test('坏消息在观察窗口结束时仍待处理，修正后按 2 秒、4 秒退避再转死信', () => {
  const before = run('poison', false).events
  assert.equal(before.filter(e => e.kind === 'fail').length, 10)
  assert.equal(before.at(-1).kind, 'fail')
  assert.equal(before.at(-1).time, 10)
  assert.match(before.at(-1).detail, /待重试/)
  assert.equal(timeline('poison', true),
    '0/enqueue 0/start 1/fail 3/retry 3/start 4/fail 8/retry 8/start 9/fail 9/dead')
})

test('同一标识二次入队，独立确认两次，不计作队列重试', () => {
  const prefix = '0/enqueue 0/start 1/apply 2/ack 3/enqueue 3/start '
  assert.equal(timeline('duplicate', false), prefix + '4/apply 5/ack')
  assert.equal(timeline('duplicate', true), prefix + '4/dedup 5/ack')
})

test('重复调用之间不共享状态，未知配置明确报错', () => {
  const edited = run('timeout')
  edited.events[0].stats.applied = 999
  assert.equal(edited.events[1].stats.applied, 0)
  assert.deepEqual(run('timeout'), run('timeout', false))
  assert.throws(() => run('unknown'), RangeError)
  assert.throws(() => run('timeout', 'false'), TypeError)
})

test('无模块加载器的普通脚本与 Node 模块给出相同的六组时间线', () => {
  const vm = require('node:vm')
  const { readFileSync } = require('node:fs')
  const scope = {}
  vm.runInNewContext(readFileSync(require.resolve('./engine.js'), 'utf8'), scope)
  for (const [scenario, fixed] of cases) {
    const browserResult = scope.QueueEngine.run(scenario, fixed)
    assert.deepEqual(JSON.parse(JSON.stringify(browserResult)), run(scenario, fixed))
  }
})
