'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const input=require('./evidence.json')
const film=require('./film.js')
const outputs=require('./build.cjs')
const lesson=film.lesson(input)

test('offline file and 11 captions reproduce exactly from the local inputs',()=>{
  const files=outputs()
  for(const [name,content] of Object.entries(files)) {
    assert.equal(fs.readFileSync(path.join(__dirname,name),'utf8')===content,true,name)
  }
  assert.doesNotMatch(files['routes.html'],/<(?:script|img|link)\b[^>]*(?:src|href)=|https?:\/\/|fetch\(/i)
  assert.equal(lesson.cues.length,11)
  const vtt=files['routes.zh-Hans.vtt'].trimEnd().split('\n\n')
  assert.equal(vtt.shift(),'WEBVTT')
  let previous='00:00:00.000'
  vtt.forEach((cue,i)=>{
    const [range,text]=cue.split('\n')
    const [start,end]=range.split(' --> ')
    assert.equal(start,previous)
    assert.ok(end>start)
    assert.equal(text,lesson.cues[i][1])
    previous=end
  })
  assert.equal(previous,'00:00:38.000')
})

function check(scene) {
  for(const [i,{run,stats,trace}] of scene.tracks.entries()) {
    assert.equal(run,scene.map.runs[film.keys[i]])
    const finished=scene.round>=run.visited.length
    const valid=finished&&run.path.length>0
    assert.equal(stats.done,finished)
    assert.equal(stats.expanded,Math.min(run.visited.length,scene.round)-Number(valid))
    assert.equal(stats.steps,valid?run.path.length-1:null)
    assert.equal(stats.cost,valid?run.cost:null)
    assert.equal(stats.sand,valid?run.sand:null)
    assert.ok(trace>=0&&trace<=1)
    if(!valid)assert.equal(trace,0)
  }
}
test('all 912 frames preserve lesson order, reveals, search prefixes and caption boundaries',()=>{
  assert.equal(film.frames,912)
  assert.equal(film.fps,24)
  const before=JSON.stringify(input)
  let last
  for(let n=0;n<film.frames;n++){
    const scene=film.state(lesson,n)
    const id=n<528||n>=816?'R010':n<684?'R023':'R011'
    assert.equal(scene.map.id,id)
    if(last?.map.id===id)assert.ok(scene.round>=last.round)
    assert.equal(scene.caption,lesson.cues.filter(c=>c[0]<=n).at(-1)[1])
    check(scene)
    last=scene
  }
  for(const n of [240,348,444,600,816,911]) {
    const scene=film.state(lesson,n)
    assert.ok(scene.tracks.every(t=>t.trace===1))
  }
  assert.equal(JSON.stringify(input)===before,true)
})
test('the arithmetic in the lesson follows the released routes, including equal paths and no path',()=>{
  const {bfs:b,dijkstra:d,astar:a}=lesson.split.runs
  assert.deepEqual([b,d,a].map(r=>[r.steps,r.sand,r.cost,r.expanded]),
    [[26,7,54,237],[28,2,36,217],[32,1,36,92]])
  assert.equal(a.steps-d.steps,(d.sand-a.sand)*4)
  assert.equal(d.cost,a.cost)
  for(const key of film.keys){
    const same=lesson.tie.runs[key], missing=lesson.blocked.runs[key]
    assert.deepEqual(same.path,lesson.tie.runs.bfs.path)
    assert.equal(same.cost,20)
    assert.equal(same.steps,20)
    assert.deepEqual([missing.cost,missing.steps,missing.sand,missing.expanded],[null,null,null,69])
  }
  assert.deepEqual(film.keys.map(k=>lesson.tie.runs[k].expanded),[179,152,20])
})
test('all 23,258 selectable rounds including zero, end and backwards scrubbing',()=>{
  let count=0
  for(const map of input.maps){
    const last=film.maxRound(map)
    assert.equal(film.explore(map,last+1).round,last)
    assert.equal(film.explore(map,-1).round,0)
    for(let r=last;r>=0;r--){
      const scene=film.explore(map,r)
      assert.equal(scene.round,r)
      check(scene)
      count++
    }
  }
  assert.equal(count,23258)
})
