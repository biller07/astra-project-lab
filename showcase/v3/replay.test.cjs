const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const path = require('node:path')
const {createHash} = require('node:crypto')
const input=require('./inputs.json')
const film=require('./film.js')
const build=require('./build.cjs')
const read = file => readFileSync(path.join(__dirname,file),'utf8')
test('input is the checked V3 release snapshot, with ten pinned sources',()=>{
  assert.equal(input.commit,'e875bebac1a5166962a4abd99a437550978b85ba')
  assert.equal(input.synthetic,true)
  assert.equal(input.sources.length,10)
  assert.equal(new Set(input.sources.map(x=>x.path)).size,10)
  assert.equal(createHash('sha256').update(read('inputs.json')).digest('hex'),
    'daf1ebd8e55b1a3f8adf7de4d375f72dd3b61006be6d594e8ebae01835a9563e')
})
test('counts reflect source events, individual comparisons and unknown answers',()=>{
  const {receipt:r,deadline:d,queue:q}=input
  for (const mode of ['before','after']) {
    assert.equal(r[mode].states.filter(x=>x==='uncertain').length,r[mode].uncertain)
    assert.equal(d[mode].matches.filter(Boolean).length,d[mode].correct)
    assert.equal(q[mode].events.filter(e=>e.kind==='apply').length,q[mode].writes)
    assert.equal(q[mode].events.filter(e=>e.kind==='start').length,q[mode].attempts)
  }
  assert.deepEqual([r.total,r.before.uncertain,r.after.uncertain,r.sameSize.changedBytes],[6,4,2,1])
  assert.deepEqual(r.sameSize.values,[159,155])
  assert.notEqual(...r.sameSize.sha256)
  assert.equal(d.retest,true)
  assert.deepEqual([d.total,d.before.correct,d.after.correct,d.unknown,d.before.unsupported,d.after.unsupported],[16,9,16,6,2,0])
  assert.equal(d.sample.after,null)
  assert.equal(d.sample.gold,null)
  assert.equal(d.sample.correction,'2027-01-12T20:00')
  assert.deepEqual([q.before.attempts,q.after.attempts,q.before.writes,q.after.writes],[2,2,2,1])
  assert.deepEqual(q.after.events.filter(e=>['apply','timeout','retry','dedup'].includes(e.kind)).map(e=>e.time),[1,3,5,6])
})
test('all 720 frame states are repeatable, including both sides of each cut',()=>{
  assert.equal(film.frames/film.fps,30)
  const ordered=Array.from({length:720},(_,i)=>film.state(input,i))
  for(let i=719;i>=0;i--){
    const state=film.state(input,i)
    assert.deepEqual(ordered[i],state)
    assert.match(state.caption,/[\u4e00-\u9fff]/)
    assert.equal(state.f,i)
  }
  for(const [i,key] of [[60,'receipt'],[252,'deadline'],[444,'queue']]) {
    assert.deepEqual(ordered[i].metric,input[key].before)
    assert.deepEqual(ordered[i+95].metric,input[key].before)
    assert.deepEqual(ordered[i+96].metric,input[key].after)
    assert.deepEqual(ordered[i+191].metric,input[key].after)
  }
})
test('single-file HTML and WebVTT rebuild byte for byte and need no network',()=>{
  for (const [name,text] of Object.entries(build()))assert.equal(read(name),text)
  const html=read('v3-replay.html')
  assert.doesNotMatch(html,/https?:|<script[^>]*src=|<link |\bfetch\(|XMLHttpRequest|localStorage|\/Users\/|\/Applications\//i)
  const subs=read('v3.zh-Hans.vtt').trim().split('\n\n').slice(1)
  assert.equal(subs.length,8)
  let previous='00:00:00.000'
  for(const [i,cue] of subs.entries()){
    const [times,copy]=cue.split('\n')
    const [from,to]=times.split(' --> ')
    assert.equal(from,previous)
    assert.ok(to>from)
    assert.equal(copy,film.cues[i][1])
    previous=to
  }
  assert.equal(previous,'00:00:30.000')
})
