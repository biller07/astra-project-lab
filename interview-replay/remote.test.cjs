'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, existsSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')
const { run, create, decide } = require('./remote.js')
const read = name => readFileSync(join(__dirname, name), 'utf8')
const worlds = ['empty', 'lost']
const policies = ['blind', 'keyed', 'reconcile']
const conditions = ['normal', 'expired', 'inconclusive']
const kinds = r => r.events.map(e => e.kind)
const refs = r => r.receipts.map(r => r.ref + '/' + r.request)

test('same four local lines cannot distinguish two different initial remote records', () => {
  const a = run('empty', 'blind')
  const b = run('lost', 'blind')
  assert.deepEqual(a.local, ['00 s  PLAN     K7  BLUE+1','01 s  SEND     A1  K7','04 s  TIMEOUT  A1','05 s  PENDING  K7'])
  assert.deepEqual(b.local, a.local)
  assert.deepEqual(a.proof, { request:'A1', key:'K7', payload:'BLUE+1', final:true, status:'CLOSED_EMPTY', receipt:null })
  assert.deepEqual(b.proof, { ...a.proof, status:'APPLIED', receipt:'R1' })
})

test('no truth or policy result before judgment and selection, all three judgments are allowed', () => {
  for (const choice of ['unknown','done','none']) {
    const s = create()
    s.select('blind')
    s.change('expired')
    s.judge('invalid')
    const { local } = s.view()
    assert.deepEqual(s.view(), { stage:'judge', local })
    s.judge(choice)
    s.judge(choice === 'unknown' ? 'done' : 'unknown')
    s.select('invalid')
    assert.deepEqual(s.view(), { stage:'choose', local, choice })
    s.select('reconcile')
    assert.equal(s.view().stage, 'review')
    assert.equal(s.view().rows.length, 3)
    assert.equal(s.view().choice, choice)
    s.reset()
    assert.deepEqual(s.view(), { stage:'judge', local })
  }
})

test('blind retry adds a second effect in the lost-response branch despite the same key', () => {
  const a = run('empty', 'blind')
  const b = run('lost', 'blind')
  assert.deepEqual(refs(a), ['R1/A2'])
  assert.deepEqual(refs(b), ['R1/A1','R2/A2'])
  assert.deepEqual(kinds(b), ['send','apply'])
  assert.equal(b.receipts[0].key, b.receipts[1].key)
})

test('a retained key deduplicates the lost response while allowing the first real effect', () => {
  const a = run('empty', 'keyed')
  const b = run('lost', 'keyed')
  assert.deepEqual(refs(a), ['R1/A2'])
  assert.deepEqual(refs(b), ['R1/A1'])
  assert.deepEqual(kinds(a), ['send','apply'])
  assert.deepEqual(kinds(b), ['send','reuse'])
  assert.deepEqual(b.events.at(-1), {kind:'reuse', receipt:'R1'})
  assert.equal(b.attempts, 2)
})

test('expiry removes only the mapping and leaves the original effect in place', () => {
  const expired = run('lost', 'keyed', 'expired')
  assert.deepEqual(expired.proof, run('lost', 'keyed').proof)
  assert.deepEqual(refs(expired), ['R1/A1','R2/A2'])
  assert.deepEqual(kinds(expired), ['send','apply'])
  assert.deepEqual(refs(run('empty','keyed','expired')), ['R1/A2'])
})

test('reconcile retries only a fenced first request and accepts a prior effect without resending', () => {
  const a = run('empty', 'reconcile')
  const b = run('lost', 'reconcile')
  assert.deepEqual(kinds(a), ['lookup','send','apply'])
  assert.deepEqual(refs(a), ['R1/A2'])
  assert.equal(a.attempts, 2)
  assert.deepEqual(kinds(b), ['lookup','accept'])
  assert.deepEqual(refs(b), ['R1/A1'])
  assert.equal(b.attempts, 1)
})

test('missing lookup gives identical pending decisions even with different hidden effects', () => {
  const a = run('empty', 'reconcile', 'inconclusive')
  const b = run('lost', 'reconcile', 'inconclusive')
  assert.deepEqual(a.events, [{kind:'lookup',result:'UNKNOWN'}, {kind:'hold'}])
  assert.deepEqual(a.events, b.events)
  assert(a.pending && b.pending)
  assert.equal(a.attempts, 1)
  assert.equal(b.attempts, 1)
  assert.deepEqual(refs(a), [])
  assert.deepEqual(refs(b), ['R1/A1'])
})

test('missing, non-final, contradictory and mismatched assertions stay pending', () => {
  const negative = run('empty', 'blind').proof
  const positive = run('lost', 'blind').proof
  assert.equal(decide(negative), 'retry')
  assert.equal(decide(positive), 'accept')
  for (const proof of [negative, positive]) {
    for (const delta of [{final:false}, {final:1}, {request:'A2'}, {key:'K8'}, {payload:'BLUE+2'},
      {status:'NOT_FOUND'}, {status:'UNKNOWN'}, {receipt:'bogus'}]) {
      assert.equal(decide({...proof, ...delta}), 'hold')
    }
  }
  for (const value of [null, undefined, {}, {...positive, receipt:null}, {...negative, receipt:'R1'}]) {
    assert.equal(decide(value), 'hold')
  }
})

for (const condition of conditions) {
  test(condition + ' · compare every policy against independent counts, receipt provenance and original evidence', () => {
    const expected = {
      blind: [1,2],
      keyed: condition === 'expired' ? [1,2] : [1,1],
      reconcile: condition === 'inconclusive' ? [0,1] : [1,1]
    }
    for (const policy of policies) {
      for (const [i, world] of worlds.entries()) {
        const r = run(world, policy, condition)
        assert.deepEqual(r.local, create().view().local)
        assert.deepEqual(r.proof, run(world, 'blind').proof)
        assert.equal(r.receipts.length, expected[policy][i])
        assert.equal(r.pending, condition === 'inconclusive' && policy === 'reconcile')
        assert.equal(r.attempts, 1 + r.events.filter(e => e.kind === 'send').length)
        assert.equal(r.events.filter(e => e.kind === 'lookup').length, Number(policy === 'reconcile'))
        assert.equal(r.receipts.length, Number(world === 'lost') + r.events.filter(e => e.kind === 'apply').length)
        assert.equal(new Set(r.receipts.map(x => x.ref)).size, r.receipts.length)
        for (const x of [...r.receipts, ...r.events.filter(e => e.kind === 'send')]) {
          assert.equal(x.key, 'K7')
          assert.equal(x.payload, 'BLUE+1')
        }
      }
    }
  })
}

test('switching policy and contract replays from the original state without accumulating retries', () => {
  const s = create()
  s.judge('unknown')
  s.select('blind')
  const previous = s.view()
  previous.rows[0].cases[1].receipts.length = 0
  s.change('expired')
  assert.equal(s.view().policy, 'keyed')
  s.change('inconclusive')
  assert.equal(s.view().policy, 'reconcile')
  s.select('blind')
  s.change('normal')
  assert.equal(s.view().rows[0].cases[1].receipts.length, 2)
  assert.equal(s.view().choice, 'unknown')
  assert.throws(() => run('other', 'blind'), RangeError)
  assert.throws(() => run('lost', 'other'), RangeError)
  assert.throws(() => run('empty', 'keyed', null), RangeError)
})

test('browser and CommonJS models match for all 18 runs', () => {
  const scope = {}
  vm.runInNewContext(read('remote.js'), scope)
  for (const c of conditions) for (const p of policies) for (const w of worlds) {
    assert.equal(JSON.stringify(scope.RemoteDrill.run(w,p,c)), JSON.stringify(run(w,p,c)))
  }
})

test('the drill uses only local assets, blocks connections and has no recording or storage hooks', () => {
  const html = read('remote.html')
  assert.match(read('index.html'), /href="remote.html"/)
  assert.match(html, /connect-src 'none'/)
  const assets = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1])
  assert.deepEqual(assets, ['style.css','remote.css','remote.js','remote-page.js','index.html'])
  for (const file of assets) assert(existsSync(join(__dirname, file)))
  const runtime = [html,...assets.slice(0,4).map(read)].join('\n')
  assert.doesNotMatch(runtime, /https?:|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|getUserMedia|MediaRecorder|@import|url\(|\.\.\//i)
})
