'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {create,samples,facts}=require('./triage.js')
const trace=require('./receipt-trace.js')
const raw=require('./ack-trace.js')
const hash=ascii=>createHash('sha256').update(ascii,'ascii').digest('hex')
const act=(g,...ids)=>ids.forEach(id=>g.act(id))

test('old engine events preserved, only actual commits produce synthetic receipts',()=>{
  for (const key of ['before','after']) {
    assert.deepEqual(trace[key].map(({time,id,kind})=>({time,id,kind})),raw[key])
    for (const e of trace[key]) assert.equal(!!e.receipt,e.kind==='apply')
  }
  assert.equal(trace.expected.sha256,hash('ABCD'))
  for(const sample of samples) {
    assert.equal(sample.current.bytes.length,trace.expected.size)
    assert.equal(sample.current.sha256,hash(sample.current.bytes))
  }
  assert.notEqual(hash('ABCD'),hash('ABXD'))
})

test('same starting alert, three evidence-based conclusions and no answer leak',()=>{
  const g=create(trace), prompt=g.view().lines
  for(const result of ['oneChanged','manySame','oneSame']) {
    assert.deepEqual(g.view().lines,prompt)
    assert.doesNotMatch(JSON.stringify(g.view()),/W1|W2|ABCD|ABXD|e12e11|bc5e59/)
    act(g,'ledger','hash')
    assert.equal(g.view().stage,'diagnose')
    assert.equal(g.view().log,undefined)
    g.act(result)
    const s=g.view()
    assert.equal(s.correct,true)
    assert.equal(s.verdict,result)
    assert.equal(s.log.length,9)
    assert.equal(s.log.at(-1).kind,'inspect')
    assert.equal(s.log.filter(e=>e.kind==='ack').length,1)
    assert.equal(s.log.filter(e=>e.kind==='retry').length,1)
    assert.equal(s.log.filter(e=>e.kind==='apply').length,result==='manySame'?2:1)
    g.act('variant')
  }
  assert.match(g.view().title,/1 \/ 3/)
})

test('queue-only evidence cannot substitute for commit or content checks, resend has no side effects',()=>{
  const g=create(trace)
  act(g,'resend','queue','queue','oneChanged','end')
  assert.equal(g.view().stage,'investigate')
  assert.deepEqual(g.view().actions.map(x=>x.id),['ledger','hash'])
  assert.match(g.view().lines.join(' '),/已拦下/)
  assert.equal(g.view().log,undefined)
  act(g,'hash','oneChanged')
  assert.equal(g.view().stage,'investigate')
  assert.doesNotMatch(g.view().lines.join(' '),/W1/)
  act(g,'ledger','manySame')
  assert.equal(g.view().correct,false)
  assert.equal(g.view().verdict,'oneChanged')
  const control=create(trace)
  act(control,'ledger','hash','oneChanged')
  assert.deepEqual(g.view().log,control.view().log)
})

test('replacing current evidence or policy changes diagnosis, invalid ledgers rejected',()=>{
  assert.equal(facts(trace,{...samples[0],side:'before'}).verdict,'manyChanged')
  assert.equal(facts(trace,{...samples[0],current:samples[1].current}).verdict,'oneSame')
  for(const change of [events=>delete events[2].receipt,events=>{events[2].receipt.ref='W2'},
    events=>{events[2].receipt.sha256=hash('ABXD')},events=>{events[1].id='M2'}]){
    const mutant=structuredClone(trace)
    change(mutant.before)
    assert.throws(()=>facts(mutant,samples[1]))
  }
})

test('replay preserves event order including equal timestamps and clamps controls, reset clears the session',()=>{
  const g=create(trace)
  const initial=g.view()
  act(g,'hash','ledger','oneSame','start','prev')
  assert.equal(g.view().index,0)
  g.act('next')
  assert.equal(g.view().log[1].time,0)
  g.seek(6)
  assert.equal(g.view('en').log[g.view().index].kind,'dedup')
  assert.equal(g.view('en').answer,'oneSame')
  g.seek(90)
  assert.equal(g.view().index,8)
  g.act('next')
  const copy=g.view()
  copy.log.length=0
  assert.equal(g.view().log.length,9)
  g.act('reset')
  assert.deepEqual(g.view(),initial)
  assert.deepEqual(create(trace).view(),initial)
})
