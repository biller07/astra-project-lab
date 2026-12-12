const {test} = require('node:test')
const assert = require('node:assert/strict')
const {run} = require('./engine.js')
const align = require('./timeline.js')

for (const [id,n] of [['timeout',11],['poison',30],['duplicate',8]]) {
  test(id+' · 对齐时间且完整保留每侧事件及最终计数',()=>{
    const pair = [run(id,false),run(id,true)]
    const frames = align(...pair)
    assert.equal(frames.length,n)
    for(const k of [0,1]){
      const observed = frames.filter(f=>f.changed[k]).map(f=>f.events[k])
      assert.deepEqual(observed,pair[k].events)
      assert.deepEqual(frames.at(-1).events[k].stats,pair[k].stats)
      frames.forEach((f,i) => {
        assert(f.events[k].time<=f.time)
        assert(f.changed.some(Boolean))
        if(i) assert(frames[i-1].time<=f.time)
        if(f.changed[k]) assert.equal(f.events[k].time,f.time)
        else assert.equal(f.events[k],frames[i-1].events[k])
      })
    }
  })
}

test('超时后等待的策略在第 4 秒还未重投，第 6 秒才幂等跳过',()=>{
  const f=align(run('timeout',false),run('timeout',true))
  const early=f.find(frame=>frame.time===4)
  assert.deepEqual(early.events.map(e=>e.kind),['apply','timeout'])
  assert.deepEqual(early.events.map(e=>e.stats.retries),[1,0])
  const late=f.find(frame=>frame.time===6)
  assert.deepEqual(late.events.map(e=>e.kind),['ack','dedup'])
})
