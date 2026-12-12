'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const Lens = require('../core.js')
const sample = require('../recovery-sample.js')
const hash = buffer => createHash('sha256').update(buffer).digest('hex')
const before = Lens.parseManifest(sample.before)
const after = Lens.parseManifest(sample.after)
const buffer = async file => Buffer.from(await file.arrayBuffer())

test('前次只列两项，待确认项没有大小、时间或摘要', () => {
  assert.deepEqual(before[1],{name:sample.target,pending:true})
  assert.equal(before.length,2)
  assert.equal(after.length,3)
  assert.deepEqual(after.map(row => row.bytes),[96,524305,96])
  for (const text of [sample.before,sample.after]) {
    assert.deepEqual(Object.keys(JSON.parse(text)),['version','files'])
    assert.doesNotMatch(text,/https?:|owner|nickname|profile|posts/)
  }
})

test('后次完整摘要不向前补证，也不能把仅在后次的路径判成新建', () => {
  const report = sample.compare()
  assert.deepEqual(report.rows.map(r => r.status),['same','uncertain','afterOnly'])
  assert.deepEqual(Lens.compareCoverage(after,before).rows.map(r => r.status),['same','uncertain','beforeOnly'])
  assert.equal(Lens.redactedComparison(report).directoryChecked,false)
  assert.match(report.rows[1].reason,/前次记录未完成/)
  const unsupported = [{...after[1],pending:true}]
  assert.equal(Lens.compareCoverage(unsupported,[after[1]]).rows[0].status,'uncertain')
})

test('独立 Node SHA-256 复核全部合成字节、路径和测试时钟', async () => {
  const files = sample.directory('original')
  for (const [i,{file,name}] of files.entries()) {
    const raw = await buffer(file)
    const reference = Buffer.alloc([96,524305,96][i],i+1)
    reference.set([255,216,255])
    assert.deepEqual(raw,reference)
    assert.deepEqual(after[i],{name,bytes:file.size,modified:file.lastModified,sha256:hash(raw)})
    assert.equal(file.name,name)
  }
})

test('反例只翻转第二张的最后一位，路径、长度和时间完全相同', async () => {
  const a = sample.directory('original'), b = sample.directory('changed')
  for (const [i,{name,file}] of a.entries()) {
    assert.deepEqual([name,file.size,file.lastModified],[b[i].name,b[i].file.size,b[i].file.lastModified])
    const left = await buffer(file), right = await buffer(b[i].file)
    if (i === 1) {
      assert.equal(left.at(-1),2)
      assert.equal(right.at(-1),3)
      assert.notEqual(hash(left),hash(right))
      assert.deepEqual(left.subarray(0,-1),right.subarray(0,-1))
    } else assert.deepEqual(left,right)
  }
})

for (const [mode,ok,issue,tail] of [
  ['original',3,null,[2,2,2,2,2]],
  ['changed',2,'damaged',[2,2,2,2,3]],
  ['missing',2,'missing',null]
]) {
  test('后次清单核对 · ' + mode, async () => {
    const history = sample.compare()
    const checked = await sample.inspect(mode)
    assert.deepEqual(checked.tail,tail)
    const {result} = checked
    assert.deepEqual(result,await Lens.audit(after,sample.directory(mode)))
    assert.deepEqual(Lens.redacted(result).counts,{
      expected:3,actual:mode === 'missing' ? 2 : 3,ok,missing:Number(issue === 'missing'),
      damaged:Number(issue === 'damaged'),extra:0,duplicate:0,unverified:0
    })
    assert.ok(result.ok.every(row => row.reason === 'SHA-256 一致'))
    if (issue) assert.equal(result[issue][0].name,sample.target)
    if (issue === 'damaged') assert.equal(result.damaged[0].reason,'内容校验不符')
    assert.deepEqual(sample.compare(),history)
  })
}

test('改用中断时的清单，第二项始终待核查，第三项都是清单外文件', async () => {
  for (const mode of ['original','changed','missing']) {
    const r = await Lens.audit(before,sample.directory(mode))
    assert.deepEqual(r.unverified.map(row => row.name),[sample.target])
    assert.equal(r.missing.length + r.damaged.length,0)
    assert.deepEqual(r.extra.map(row => row.name),[after[2].name])
  }
})

test('样本调用原有解析、比较和体检函数，比较阶段不创建文件', async () => {
  const calls = []
  const spy = {}
  for (const name of ['parseManifest','compareCoverage','audit']) {
    spy[name] = (...args) => { calls.push(name); return Lens[name](...args) }
  }
  const context = vm.createContext({ReceiptLens:spy})
  vm.runInContext(readFileSync(require.resolve('../recovery-sample.js'),'utf8'),context)
  context.RecoverySample.compare()
  assert.deepEqual(calls,['parseManifest','parseManifest','compareCoverage'])
  context.File = File
  await context.RecoverySample.inspect('original')
  assert.deepEqual(calls.slice(3),['parseManifest','audit'])
})

test('体检只读，反复切换或取消均不改变已有回执与样本', async () => {
  const files = sample.directory('original')
  const snapshot = () => Promise.all(files.map(async ({name,file}) => [name,file.lastModified,hash(await buffer(file))]))
  const first = await snapshot()
  const receipt = sample.compare()
  await Lens.audit(after,files)
  const stop = new AbortController()
  stop.abort()
  await assert.rejects(sample.inspect('original',stop.signal),{name:'AbortError'})
  assert.throws(() => sample.directory('unexpected'),/未知目录/)
  for (const mode of ['missing','changed','original']) await sample.inspect(mode)
  assert.deepEqual(await snapshot(),first)
  assert.deepEqual(sample.compare(),receipt)
})
