'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const graph=require('../route-graphic.js')
const {parse}=require('../route.js')
require('../route-example.js')
const sample=parse(globalThis.traceRouteExample)
const blocked=parse(JSON.stringify(require('../examples/unreachable.json')))
test('one-click example is the exact file input and has six search results',()=>{
  assert.equal(globalThis.traceRouteExample,fs.readFileSync(path.join(__dirname,'../examples/route.json'),'utf8'))
  assert.equal(graph.limit(sample,'dijkstra'),266)
  assert.equal(graph.limit(sample,'astar'),57)
  assert.equal(graph.limit(sample,'bfs'),229)
})
test('same round, independent finish times, no fabricated final cost',()=>{
  const left=sample.runs.uniform.astar,right=sample.runs.weighted.astar
  assert.deepEqual(graph.summary(left,56),{cost:20,steps:20,visited:21,state:'已到达'})
  assert.deepEqual(graph.summary(right,56),{cost:null,steps:null,visited:56,state:'搜索中'})
  assert.deepEqual(graph.summary(right,57),{cost:26,steps:26,visited:57,state:'已到达'})
  assert.deepEqual(graph.summary(blocked.runs.weighted.astar,1),{cost:null,steps:null,visited:1,state:'不可达'})
})
test('graphics preserve dimensions, step numbers, endpoints and unit labels',()=>{
  for (const data of [sample,blocked]) {
    for (const kind of Object.keys(graph.names)) {
      for (const mode of graph.modes) {
        const run=data.runs[mode][kind]
        const markup=graph.gridGraphic(data,kind,mode)
        assert.equal((markup.match(/data-at=/g)||[]).length,run.visited.length+Number(run.path.length>0))
        assert.ok(markup.includes('>S</text>')&&markup.includes('>G</text>'))
      }
      const svg=graph.renderSVG(data,kind)
      assert.match(svg,/repeatCount="indefinite"/)
      assert.match(svg,/个节点/)
      assert.doesNotMatch(svg,/毫秒|\bms\b|耗时|<script|NaN|undefined|Infinity/)
      if (data===blocked) {
        assert.doesNotMatch(svg,/polyline|代价 0|0 步/)
        assert.equal(svg.split('不可达').length-1,2)
      } else {
        assert.match(svg,/代价 20 点/)
        assert.equal(svg.split('<polyline').length-1,2)
      }
    }
  }
  assert.throws(()=>graph.renderSVG(sample,'other'))
})
test('derive expansions from old replay-v1 records without reinterpreting visits',()=>{
  for (const data of [sample,blocked]) for (const mode of graph.modes)
    for (const run of Object.values(data.runs[mode])) {
      for(let round=0;round<=run.visited.length+1;round++){
        const expected=run.visited.slice(0,round).filter(id=>id!==data.grid.goal).length
        assert.equal(graph.expanded(graph.summary(run,round)),expected)
      }
    }
})
