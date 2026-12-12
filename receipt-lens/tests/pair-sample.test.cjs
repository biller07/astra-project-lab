'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
require('../sample.js')
require('../pair-sample.js')

function records(text) {
  const { version, files } = JSON.parse(text)
  assert.equal(version, 1)
  assert.ok(files && typeof files === 'object' && !Array.isArray(files))
  assert.equal(Object.keys(files).length, 5)
  const entries = new Map(Object.values(files).map(row => [row.name, row]))
  assert.equal(entries.size, 5)
  return entries
}

test('paired v1 samples keep the photo, omit its live clip, retry wind data and add a note', async () => {
  const pair = await ReceiptPairSample()
  const a = records(pair.before)
  const b = records(pair.after)
  assert.equal(new Set([...a.keys(), ...b.keys()]).size, 6)
  assert.deepEqual([...a.keys()].filter(name => !b.has(name)), ['实况/白塔.mp4'])
  assert.deepEqual([...b.keys()].filter(name => !a.has(name)), ['记录/日落.txt'])
  const photo = a.get('实况/白塔.jpg')
  assert.deepEqual(photo, { name: '实况/白塔.jpg', bytes: 2048, modified: 1704067200000 })
  assert.deepEqual(photo, b.get(photo.name))
  assert.deepEqual(a.get('记录/风速.csv'), { name: '记录/风速.csv', pending: true })
  assert.ok(!b.get('记录/风速.csv').pending)
  assert.deepEqual(a.get('记录/观测札记.md'), b.get('记录/观测札记.md'))
})

test('all digests match original synthetic bytes, including a single-byte tide edit', async () => {
  const pair = await ReceiptPairSample()
  const tides = []
  for (const after of [false, true]) {
    const rows = records(after ? pair.after : pair.before)
    // Reuse the existing folder demo's actual CSV bytes, independently of its manifest.
    const { files } = await ReceiptSample(after)
    const csv = files.find(item => item.name === '记录/潮位.csv').file
    const tide = Buffer.from(await csv.arrayBuffer())
    tides.push(tide)
    const sources = {
      '记录/潮位.csv': tide,
      '记录/观测札记.md': '# 海岸观察\n\n晨雾散去，礁石边露出一排潮池。\n',
      ...(after ? {
        '记录/风速.csv': '时刻,风速（厘米每秒）\n06:00,215\n06:15,218\n',
        '记录/日落.txt': '白塔的影子越过潮线。\n'
      } : { '实况/白塔.mp4': Buffer.alloc(8192, 0x4c) })
    }
    for (const [name, data] of Object.entries(sources)) {
      const row = rows.get(name)
      assert.equal(row.bytes, Buffer.byteLength(data))
      assert.equal(row.sha256, createHash('sha256').update(data).digest('hex'))
    }
  }
  const [left, right] = tides
  assert.equal(left.length, right.length)
  assert.equal(left.filter((byte, i) => byte !== right[i]).length, 1)
})

test('legacy mode removes only digests and leaves matching size and time for the edited CSV', async () => {
  const original = await ReceiptPairSample()
  const legacy = await ReceiptPairSample(true)
  for (const side of ['before', 'after']) {
    const stripped = JSON.parse(original[side])
    for (const row of Object.values(stripped.files)) delete row.sha256
    assert.deepEqual(JSON.parse(legacy[side]), stripped)
  }
  for (const side of [legacy.before, legacy.after]) {
    assert.deepEqual(records(side).get('记录/潮位.csv'), {
      name: '记录/潮位.csv', bytes: 956, modified: 1704067200000
    })
  }
  assert.deepEqual(await ReceiptPairSample(), original)
})

test('switching to legacy evidence changes exactly two verdicts and preserves the path set', async () => {
  const { parseManifest, compareReceipts, redactedComparison } = require('../core.js')
  const check = async legacy => {
    const {before,after} = await ReceiptPairSample(legacy)
    return compareReceipts(parseManifest(before),parseManifest(after))
  }
  const regular = await check(false)
  const legacy = await check(true)
  assert.deepEqual(regular.counts, {added:1, missing:1, changed:1, uncertain:2, same:1})
  assert.deepEqual(legacy.counts, {added:1, missing:1, changed:0, uncertain:4, same:0})
  const cases = report => Object.fromEntries(report.rows.map(row => [row.name, row.status]))
  assert.deepEqual(cases(regular), {
    '实况/白塔.jpg':'uncertain', '实况/白塔.mp4':'missing', '记录/潮位.csv':'changed',
    '记录/风速.csv':'uncertain', '记录/观测札记.md':'same', '记录/日落.txt':'added'
  })
  assert.deepEqual(cases(legacy), {...cases(regular), '记录/潮位.csv':'uncertain', '记录/观测札记.md':'uncertain'})
  assert.deepEqual(redactedComparison(regular), require('../examples/comparison.report.json'))
})
