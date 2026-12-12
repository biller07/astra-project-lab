'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { PassThrough } = require('node:stream')
const { run, wrap } = require('./triage-terminal.cjs')

const digest = '0123456789abcdef'.repeat(4)
const labels = ['核对长度', '比较摘要', '读取标记', '检查结果', '继续', '重新开始']

function fixture(t, { columns = 80, rows = 32, width } = {}) {
  const input = new PassThrough()
  input.setRawMode = value => { input.isRaw = value }
  const output = Object.assign(new PassThrough(), { columns, rows })
  const frames = [], calls = []
  output.on('data', chunk => frames.push(chunk.toString()))
  const game = {
    view(language) {
      assert.equal(language, 'zh')
      const next = calls.length > 0
      return {
        stage: next ? 'investigate' : 'plan',
        title: next ? '下一步' : '选择一个操作',
        lines: ['结果，示例 ABC 中文。', 'SHA-256 ' + digest],
        actions: labels.slice(0, next ? 2 : 6).map((label, i) => ({
          label, id: (next ? 'step-' : 'plan-') + i
        }))
      }
    },
    act(id) { calls.push(id) }
  }
  const stop = run(game, { input, output, width })
  t.after(stop)
  const key = bytes => input.write(bytes)
  const screen = () => frames.at(-1).replace(/^\x1b\[2J\x1b\[H/, '')
  return { key, frames, calls, screen, input, output }
}

test('digits call the current action IDs and a new screen can have fewer buttons', t => {
  const { key, screen, calls } = fixture(t)
  assert.match(screen(), /> 1\. 核对长度/)
  key('6')
  assert.match(screen(), /下一步/)
  key('6')
  key('0')
  key('2')
  key('1')
  assert.deepEqual(calls, ['plan-5', 'step-1', 'step-0'])
})

test('up and down wrap, Enter confirms once and new choices start at the first item', t => {
  const { key, screen, calls } = fixture(t)
  key('\x1b[A')
  assert.match(screen(), /> 6\. 重新开始/)
  key('\x1b[B')
  key('\x1b[B')
  assert.match(screen(), /> 2\. 比较摘要/)
  assert.deepEqual(calls, [])
  key('\r')
  assert.match(screen(), /> 1\. 核对长度/)
  key('\n')
  assert.deepEqual(calls, ['plan-1', 'step-0'])
})

test('ordinary characters are ignored, and quitting restores the terminal without another action', t => {
  const { key, input, frames, calls } = fixture(t)
  assert.equal(input.isRaw, true)
  const count = frames.length
  key('xyz测试')
  assert.equal(frames.length, count)
  key('q')
  assert.equal(input.isRaw, false)
  assert.equal(input.listenerCount('keypress'), 0)
  assert.match(frames.at(-1), /\x1b\[\?25h\x1b\[\?1049l/)
  assert.deepEqual(calls, [])
})

test('mixed-width text keeps the full hash and breaks before a wide glyph at the margin', () => {
  const prefix = 'x'.repeat(23)
  assert.deepEqual(wrap(prefix + '验\n' + digest, 24), [
    prefix, '验', digest.slice(0, 24), digest.slice(24, 48), digest.slice(48)
  ])
  assert.deepEqual(wrap(prefix + 'e\u0301中', 24), [prefix + 'e\u0301', '中'])
})

test('every visible line including the controls fits both 32 and 24 columns after resize', t => {
  const { key, screen, output } = fixture(t, { width: 32 })
  for (const limit of [32, 24]) {
    if (limit === 24) {
      output.columns = 24
      output.emit('resize')
    }
    key('\x1b[B')
    const lines = screen().split('\r\n')
    // The fixture contains only ASCII, Chinese characters and full-width punctuation.
    const widths = lines.map(line => [...line].reduce((n, c) => n + (c.charCodeAt(0) < 128 ? 1 : 2), 0))
    assert.equal(Math.max(...widths), limit)
    assert.ok(lines.join('').includes(digest))
    assert.match(screen(), /q 退出/)
  }
})

test('a short viewport can page through evidence and reveal the focused action', t => {
  const { key, screen, calls } = fixture(t, { columns: 24, rows: 8 })
  assert.match(screen(), /翻页/)
  assert.match(screen(), /选择一个操作/)
  key('\x1b[6~')
  assert.doesNotMatch(screen(), /选择一个操作/)
  key('\x1b[5~')
  assert.match(screen(), /选择一个操作/)
  key('\x1b[A')
  assert.match(screen(), /> 6\. 重新开始/)
  assert.ok(screen().split('\r\n').length <= 8)
  assert.deepEqual(calls, [])
})

test('Chinese question marks and full stops stay with the preceding glyph at 24 columns', () => {
  const lead = '中'.repeat(11)
  assert.deepEqual(wrap(lead + '文？下一步', 24), [lead, '文？下一步'])
  assert.deepEqual(wrap(lead + '文。', 24), [lead, '文。'])
})
