'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { replay,take,schedules,policies,cuts } = require('./race.js')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8')
const kinds = log => log.map(e=>e.event).join(' ')
const last = log => log.at(-1)
const tally = log => {
  const v=last(log)
  return [v.requests,v.commits.length,v.conflicts,v.acknowledgements.length,
    v.acknowledgements.filter(a=>a.duplicate).length]
}

test('all 20 ordered interleavings are reachable from any initial order via A/B turns',()=>{
  const all=Array.from({length:64},(_,n)=>n.toString(2).padStart(6,'0').replaceAll('0','A').replaceAll('1','B'))
  assert.deepEqual(schedules,all.filter(order=>order.split('A').length===4))
  for (const start of schedules) for (const target of schedules) {
    let order=start
    for (let i=0;i<6;i++) {
      order=take(order,i,target[i])
      assert.equal(order.slice(0,i+1),target.slice(0,i+1))
      assert(schedules.includes(order))
    }
    assert.equal(order,target)
  }
})

test('serial paths agree with the prior fixed M1 duplicate-delivery scene',()=>{
  const old = require('./engine.js').run('duplicate',true)
  assert.deepEqual(old.events.map(e=>e.kind),['enqueue','start','apply','ack','enqueue','start','dedup','ack'])
  for(const log of Object.values(replay('AAABBB').traces)) {
    assert.deepEqual(tally(log),[old.stats.attempts,old.stats.applied,0,
      old.events.filter(e=>e.kind==='ack').length,old.stats.skipped])
    assert.equal(kinds(log),'miss commit ackNew hit skip ackDuplicate')
  }
})

test('two stale misses yield two effects without a unique claim and one with it',()=>{
  const {plain,unique,atomic}=replay().traces
  assert.equal(kinds(plain),'miss miss commit commit ackNew ackNew')
  assert.deepEqual(last(plain).commits,['WA','WB'])
  assert.deepEqual(tally(plain),[2,2,0,2,0])
  assert.equal(kinds(unique),'miss miss commit conflict ackNew ackDuplicate')
  assert.deepEqual(tally(unique),[2,1,1,2,1])
  assert.deepEqual(atomic,unique)
})

test('a duplicate can be acknowledged before the consumer that committed',()=>{
  const log=replay('ABABBA').traces.atomic
  assert.deepEqual(last(log).acknowledgements,[
    {actor:'B',ref:'WA',duplicate:true},{actor:'A',ref:'WA',duplicate:false}
  ])
  assert.deepEqual(last(replay('ABBBAA').traces.unique).commits,['WB'])
})

test('orphan blocks the unique policy, rollback lets B commit, no acknowledgement on a marker alone',()=>{
  const {plain,unique,atomic}=replay('ABABAB','A').traces
  assert.equal(kinds(plain),'miss miss orphan commit stopped ackNew')
  assert.equal(kinds(unique),'miss miss orphan conflict stopped hold')
  assert.equal(kinds(atomic),'miss miss rollback commit stopped ackNew')
  assert.deepEqual(unique[2].markers,['A'])
  assert.deepEqual(atomic[2].markers,[])
  assert.deepEqual(tally(unique),[2,0,1,0,0])
  assert.deepEqual(tally(atomic),[2,1,0,1,0])
  assert.deepEqual(last(atomic).commits,['WB'])
})

test('cut fires only after a successful claim, never on a hit or conflict',()=>{
  for(const log of Object.values(replay('AAABBB','B').traces)) {
    assert.equal(kinds(log),'miss commit ackNew hit skip ackDuplicate')
  }
  const {plain,unique,atomic}=replay('ABABAB','B').traces
  assert.equal(plain[3].event,'orphan')
  assert.equal(unique[3].event,'conflict')
  assert.equal(atomic[3].event,'conflict')
  assert.deepEqual(tally(atomic),[2,1,1,2,1])
})

test('all 1080 snapshots retain ordered markers, effects, actual conflicts and justified acknowledgements',()=>{
  let n=0
  for(const order of schedules) for(const cut of cuts) for(const policy of policies) {
    const log=replay(order,cut).traces[policy]
    const markers=[],commits=[],delivered=new Set(),acknowledged=new Set()
    let conflicts=0
    for (const [i,e] of log.entries()) {
      n++
      assert.equal(e.actor,order[i])
      assert.equal(e.step,i+1)
      assert.equal(e.phase,['read','write','ack'][order.slice(0,i).split(e.actor).length-1])
      delivered.add(e.actor)
      if(e.event==='orphan'||e.event==='commit') markers.push(e.actor)
      if(e.event==='commit') commits.push('W'+e.actor)
      if(e.event==='conflict') conflicts++
      if(e.event.startsWith('ack')) acknowledged.add(e.actor)
      assert.equal(e.requests,delivered.size)
      assert.equal(e.conflicts,conflicts)
      assert.deepEqual(e.markers,markers)
      assert.deepEqual(e.commits,commits)
      assert.equal(e.acknowledgements.length,acknowledged.size)
      for (const a of e.acknowledgements) {
        assert(acknowledged.has(a.actor))
        assert(commits.includes(a.ref))
        assert.equal(a.duplicate,a.ref!=='W'+a.actor)
      }
      if(policy!=='plain')assert(markers.length<=1)
      if(policy==='atomic')assert.equal(markers.length,commits.length)
    }
    if(policy==='atomic')assert.equal(commits.length,1)
  }
  assert.equal(n,1080)
})

test('without cuts, exactly 12 schedules have two stale misses and a second plain commit',()=>{
  const traces=schedules.map(o=>replay(o).traces)
  assert.equal(traces.filter(t=>last(t.plain).commits.length===2).length,12)
  for (const t of traces) {
    assert.deepEqual(t.unique,t.atomic)
    assert.equal(last(t.unique).conflicts,last(t.plain).commits.length-1)
    assert.equal(last(t.unique).acknowledgements.filter(a=>a.duplicate).length,1)
  }
})

test('invalid order, cut and attempts to advance a completed actor fail explicitly',()=>{
  for (const order of ['','AAAAAB','AABBB','AaABBB','ABABAB\n',null,{},1]) {
    assert.throws(()=>replay(order),RangeError)
  }
  for(const cut of [null,'AA','B ',true,{}])assert.throws(()=>replay('AAABBB',cut),RangeError)
  for(const args of [[3,'A'],[6,'B'],[-1,'A'],[0,'X'],[1.5,'B']]) {
    assert.throws(()=>take('AAABBB',...args),RangeError)
  }
})

test('timestamps, private input and mutable previous runs do not affect the export',()=>{
  const a=replay()
  a.traces.unique[4].acknowledgements[0].ref='edited'
  a.traces.plain[3].commits.push('edited')
  assert.equal(last(a.traces.unique).acknowledgements[0].ref,'WA')
  assert.deepEqual(last(a.traces.plain).commits,['WA','WB'])
  assert.deepEqual(replay(),replay('ABABAB','none'))
  assert.equal(read('race-example.json'),JSON.stringify(replay('ABABAB','A'))+'\n')
})

test('browser and module produce byte-equivalent exports for every schedule and cut',()=>{
  const scope={}
  vm.runInNewContext(read('race.js'),scope)
  for(const o of schedules)for(const c of cuts) {
    assert.equal(JSON.stringify(scope.RaceLab.replay(o,c)),JSON.stringify(replay(o,c)))
  }
})

test('all links are local, original drill remains reachable, new exercise uses no network or storage',()=>{
  const html=read('race.html')
  assert.match(read('index.html'),/href="commit.html"/)
  assert.match(read('index.html'),/href="race.html"/)
  for(const [,file] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.match(file,/^[\w.-]+$/)
    assert(fs.existsSync(path.join(__dirname,file)))
  }
  assert.match(html,/connect-src 'none'/)
  assert.doesNotMatch(html+read('race.js')+read('race-page.js')+read('race.css'),
    /https?:|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|document\.cookie|getUserMedia|@import|\burl\(|\.\.\//i)
})
