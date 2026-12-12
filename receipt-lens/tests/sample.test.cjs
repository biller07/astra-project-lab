'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { parseManifest, audit, redacted } = require('../core.js')
require('../sample.js')

test('the two built-in snapshots share a manifest and differ by a one-byte edit, omissions and additions', async () => {
  const a = await ReceiptSample(false)
  const b = await ReceiptSample(true)
  assert.equal(a.text, b.text)
  const entries = parseManifest(a.text)
  const before = await audit(entries, a.files)
  const after = await audit(entries, b.files)
  assert.deepEqual(redacted(before).counts, {
    expected:8, actual:8, ok:5, missing:2, damaged:1, extra:2, duplicate:1, unverified:0
  })
  assert.equal(after.ok.length, 8)
  assert.deepEqual(redacted(after).issues, [])
  const changed = before.damaged[0]
  assert.equal(changed.bytes, changed.expectedBytes)
  const content = async source => Buffer.from(await source.files.find(f => f.name === changed.name).file.arrayBuffer())
  const [left,right] = await Promise.all([content(a),content(b)])
  assert.equal(left.filter((v,i) => v !== right[i]).length, 1)
  assert.equal(before.extra.some(r => r.name === before.duplicate[0].name), true)
  assert.doesNotMatch(JSON.stringify(redacted(before)), /[\u4e00-\u9fff]|[0-9a-f]{64}|\.svg|\.csv/)
})

test('optional generator writes the same synthetic data once and refuses to overwrite', async () => {
  const temp = fs.mkdtempSync(path.join(__dirname, '.sample-'))
  try {
    fs.mkdirSync(path.join(temp, 'examples'))
    for (const name of ['sample.js','examples/create-demo.cjs']) {
      fs.copyFileSync(path.join(__dirname,'..',name), path.join(temp,name))
    }
    const run = () => spawnSync(process.execPath,['examples/create-demo.cjs'],{cwd:temp,encoding:'utf8'})
    assert.equal(run().status,0)
    const unchanged = new Map()
    for (const after of [false,true]) {
      const dir = path.join(temp,'examples','demo',after ? 'after' : 'before')
      const {text,files} = await ReceiptSample(after)
      assert.equal(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'),text)
      for (const {name,file} of files) {
        const output = path.join(dir,name)
        const bytes = fs.readFileSync(output)
        assert.deepEqual(bytes,Buffer.from(await file.arrayBuffer()))
        if (after) {
          const expected = parseManifest(text).find(e => e.name === name)
          assert.equal(createHash('sha256').update(bytes).digest('hex'),expected.sha256)
        }
        unchanged.set(output,fs.statSync(output).mtimeMs)
      }
    }
    const again = run()
    assert.equal(again.status,1)
    assert.match(again.stderr,/不会覆盖/)
    for (const [file,time] of unchanged) assert.equal(fs.statSync(file).mtimeMs,time)
  } finally {
    fs.rmSync(temp,{recursive:true,force:true})
  }
})
