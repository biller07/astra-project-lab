const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const vm = require('node:vm')
const {renderSVG} = require('../export.js')
require('../example.js')

function sample() {
  return {source:'synthetic', ...structuredClone(globalThis.traceExample)}
}

function makeReport(ms, count = 1) {
  const run = {version:'版'.repeat(18), cases: Array.from({length:count},(_,i) => ({
    name: '测'.repeat(22) + String(i+1).padStart(2,'0'), ms, ok:true
  }))}
  return {source:'custom', before:run, after:structuredClone(run)}
}

test('example export is deterministic, attributed and uses paired passing durations', () => {
  const input = sample()
  const svg = renderSVG(input)
  assert.equal(renderSVG(sample()), svg)
  assert.deepEqual(input,sample())
  assert.match(svg, /width="1280" height="720" viewBox="0 0 1280 720"/)
  assert.match(svg, /合成示例数据/)
  for (const t of ['v0.8.1','v0.8.2','3\/5 通过','5\/5 通过','1264 ms','948 ms']) {
    assert.ok(svg.includes(t))
  }
  assert.equal((svg.match(/>已修复</g) || []).length, 2)
  for (const row of input.before.cases) assert.ok(svg.includes('>' + row.name + '<'))
  assert.doesNotMatch(svg, /<script|<foreignObject|href=|url\(|<!DOCTYPE|<image|<style/i)
})

test('SMIL loops stay in sync with the two-second baseline and final hold', () => {
  const svg = renderSVG(sample())
  assert.match(svg, /keyTimes="0;0.25;0.28125;1"/)
  assert.match(svg, /keyTimes="0;0.5875;0.625;1"/)
  const animations = Array.from(svg.matchAll(/<animate [^>]+\/>/g), m => m[0])
  assert.ok(animations.length >= 10)
  for (const tag of animations) {
    assert.match(tag, /dur="8s" repeatCount="indefinite"/)
    const times = tag.match(/keyTimes="([^"]+)"/)[1].split(';').map(Number)
    assert.equal(times.length, tag.match(/values="([^"]+)"/)[1].split(';').length)
    assert.equal(times[0],0)
    assert.equal(times.at(-1),1)
    for (let i=1; i<times.length; i++) assert.ok(times[i] > times[i-1])
    assert.ok(times.at(-2) <= 5/8)
  }
  const fallback = svg.replace(/<g opacity="0">.*?<\/g>/gs,'').replace(/<animate [^>]+\/>/g,'')
  for (const label of ['3/5 通过','5/5 通过','1264 ms','948 ms']) assert.ok(fallback.includes(label))
  assert.doesNotMatch(fallback,/耗时合计只统计/)
})

test('untrusted labels remain text and malformed measurements cannot become markup', () => {
  const input = makeReport(0)
  input.before.version = `<v "&'>`
  input.before.cases[0].name = input.after.cases[0].name = '</text><script>1'
  const svg = renderSVG(input)
  assert.match(svg, /&lt;v &quot;&amp;&apos;&gt;/)
  assert.match(svg, /&lt;\/text&gt;&lt;script&gt;1/)
  assert.doesNotMatch(svg, /<script|NaN|Infinity|合成示例数据/)
  assert.match(svg, /自定义数据/)
  input.before.cases[0].ms = '0" onload="x'
  assert.throws(() => renderSVG(input))
  input.before.cases[0].ms = 0
  input.before.version = 'a\u0000b'
  assert.throws(() => renderSVG(input))
})

test('regressions and failures are kept separate and no invented total is shown', () => {
  const input = makeReport(0,2)
  input.before.cases[0].ok = false
  input.after.cases.forEach(row => { row.ok = false })
  const svg = renderSVG(input)
  assert.match(svg, />均失败</)
  assert.match(svg, />回归</)
  assert.match(svg, /没有两版均通过的用例/)
  assert.doesNotMatch(svg, /→|NaN|Infinity/)
})

test('maximum row count, labels and times stay finite without truncating data', () => {
  const input = makeReport(999999.99,12)
  const svg = renderSVG(input)
  assert.doesNotMatch(svg, /undefined|NaN|Infinity/)
  assert.match(svg, /11999999\.88 ms/)
  assert.equal((svg.match(/textLength="254"/g) || []).length,12)
  assert.equal((svg.match(/textLength="193"/g) || []).length,2)
  assert.equal((svg.match(/>999999\.99 ms</g) || []).length,24)
  for (const item of input.before.cases) assert.ok(svg.includes(item.name))
})

test('plain browser scripts and CommonJS agree', () => {
  const context = vm.createContext({TextEncoder})
  for (const name of ['report','export']) {
    vm.runInContext(readFileSync(require.resolve('../' + name + '.js'),'utf8'),context)
  }
  assert.equal(context.TraceExport.renderSVG(sample()),renderSVG(sample()))
})
