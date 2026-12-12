const test = require('node:test')
const assert = require('node:assert/strict')
const {parse,compare} = require('../report.js')
require('../example.js')
function custom(change) {
  const input = structuredClone(globalThis.traceExample)
  change(input)
  return parse(JSON.stringify(input))
}
test('sample evidence counts only paired passing cases', () => {
  const report = parse(JSON.stringify(globalThis.traceExample),true)
  const s = compare(report)
  assert.equal(report.source, 'synthetic')
  assert.deepEqual([s.passedBefore,s.passedAfter,s.fixed,s.broken,s.matched,s.oldTime,s.newTime,s.percent],
    [3,5,2,0,3,1264,948,-25])
})
test('name alignment and untrusted source label', () => {
  const r = custom(x => { x.source = 'synthetic'; x.after.cases.reverse() })
  assert.equal(r.source,'custom')
  assert.deepEqual(r.after,globalThis.traceExample.after)
})
test('all failure, regression and zero baseline', () => {
  const r = custom(x => { x.after.cases.forEach(c => c.ok = false) })
  const s = compare(r)
  assert.deepEqual([s.percent,s.matched,s.broken,s.unresolved], [null,0,3,2])
  assert.equal(compare(custom(x => x.before.cases.forEach(c => c.ms=0))).percent,null)
})
test('no rounding noise in sums', () => {
  const r = custom(x => {
    x.before.cases.forEach(c => Object.assign(c,{ms:0.1,ok:true}))
    x.after.cases.forEach(c => c.ms=0.1)
  })
  assert.equal(compare(r).percent,0)
})
test('reject malformed input before replacing the current report', () => {
  for (const value of ['null','[','{}',' '.repeat(65537)]) assert.throws(() => parse(value))
  for (const change of [
    x => x.after.cases.pop(), x => x.after.cases[0].name='missing',
    x => x.before.cases[1].name='冷启动 ', x => x.before.version=' ',
    x => x.after.version='x'.repeat(19), x => x.after.version='\u0000',
    x => x.before.cases[0].name='😀'.repeat(25), x => x.before.cases=[],
    x => x.after.cases[0].ok='true', ...[-1, 0.255, null, '0', 1000000].map(t=>x=>x.after.cases[0].ms=t)
  ]) assert.throws(() => custom(change))
})
test('bundled JSON and animated example match the renderer',()=>{
  assert.deepEqual(require('../examples/synthetic.json'),globalThis.traceExample)
  const svg = require('../export.js').renderSVG(parse(JSON.stringify(globalThis.traceExample),true))
  assert.equal(require('node:fs').readFileSync(require('node:path').join(__dirname,'../examples/demo.svg'),'utf8'),svg)
})
