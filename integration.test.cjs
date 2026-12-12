// Cross-project checks. Each app keeps its own offline files at runtime.
'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {join} = require('node:path')
const log = require('./queue-clinic/ack-log.cjs')
const drill = require('./interview-replay/ack.js')
const engine = require('./route-race/engine.js')
const exporter = require('./route-race/replay.js')
const importer = require('./trace-studio/route.js')
const read = path => readFileSync(join(__dirname, path), 'utf8')

test('Queue Clinic regenerates the exact log used for both interview rounds', () => {
  assert.equal(read('interview-replay/ack-trace.js'), log())
  const trace = require('./interview-replay/ack-trace.js')
  const {phase, results} = drill.demo(trace)
  assert.equal(phase, 'done')
  assert.deepEqual(results.map(r => [r.key, r.kind, r.times, r.repeat]), [
    ['before', 'start', [0, 3], true], ['before', 'apply', [1, 4], true],
    ['after', 'start', [0, 5], true], ['after', 'apply', [1], false]
  ])
  for (const item of results) assert.equal(item.second, item.repeat)
})

test('The poison drill distinguishes the final failure from the same-second dead letter', () => {
  const generate = require('./queue-clinic/poison-log.cjs')
  const poison = require('./interview-replay/poison.js')
  assert.equal(read('interview-replay/poison-trace.js'), generate())
  const trace = require('./interview-replay/poison-trace.js')
  const after = poison.frames(trace.after)
  const before = poison.frames(trace.before)
  const key = e => [e.time, e.kind, e.attempts, e.retries, e.dead]
  assert.deepEqual(after.slice(-2).map(key), [
    [9, 'fail', 3, 2, false], [9, 'dead', 3, 2, true]
  ])
  assert.deepEqual(key(before.at(-1)), [10, 'fail', 10, 9, false])
  assert.deepEqual(poison.diagnose(trace).map(f => f.answer), ['2', '9', 'no', 'pending'])
})

function roundTrip(preset, seed, edit = () => {}) {
  const grid = engine.generate(preset, seed)
  edit(grid)
  const bytes = exporter.stringify({grid, seed, preset, weighted: true})
  const loaded = importer.parse(bytes)
  assert.deepEqual(loaded.grid, grid)
  assert.equal(loaded.preset, preset)
  assert.equal(loaded.seed, seed)
  assert.deepEqual(loaded.runs, JSON.parse(bytes).runs)
  for (const group of Object.values(loaded.runs)) {
    assert.equal(group.dijkstra.cost, group.astar.cost)
  }
  return bytes
}

test('Route Race exports round-trip through Trace Studio across 16 preset/seed pairs', () => {
  for (const preset of ['blank', 'detour', 'random', 'maze']) {
    for (const seed of [0, 42, 1234567, 0xffffffff]) roundTrip(preset, seed)
  }
})

test('Both apps ship the current reachable and unreachable playback examples', () => {
  const open = roundTrip('detour', 42)
  const blocked = roundTrip('detour', 42, ({cells, cols, start}) => {
    for (const offset of [1, -1, cols, -cols]) cells[start + offset] = 0
  })
  assert.equal(read('route-race/examples/replay.json'), open)
  assert.equal(read('trace-studio/examples/route.json'), open)
  for (const name of ['route-race', 'trace-studio']) {
    assert.equal(read(name + '/examples/unreachable.json'), blocked)
  }
})

test('An edited map preserves its endpoints and rejects a changed cost or unit', () => {
  const data = JSON.parse(roundTrip('blank', 123, grid => {
    grid.start = 0
    grid.goal = 4
    grid.cells[1] = 5
    grid.cells[2] = 0
  }))
  data.runs.weighted.astar.cost++
  assert.throws(() => importer.parse(JSON.stringify(data)))
  data.runs.weighted.astar.cost--
  data.units.visited = 'ms'
  assert.throws(() => importer.parse(JSON.stringify(data)))
})

test('Queue, interview and checksum tools agree on commits versus bytes at inspection', () => {
  const {createHash} = require('node:crypto')
  const generate = require('./queue-clinic/receipt-log.cjs')
  const triage = require('./interview-replay/triage.js')
  const trace = require('./interview-replay/receipt-trace.js')
  const lens = require('./receipt-lens/core.js')
  assert.equal(read('interview-replay/receipt-trace.js'),generate())
  const manifest = ({size,sha256}) => lens.parseManifest(JSON.stringify({
    version:1,files:[{name:'M1.bin',bytes:size,sha256}]
  }))
  const drill = triage.create(trace)
  const seen = []
  for (const {side,current} of triage.samples) {
    const commits = trace[side].filter(e => e.kind === 'apply')
    const bytes = Buffer.from(current.bytes, 'ascii')
    const digest = createHash('sha256').update(bytes).digest('hex')
    assert.equal(current.sha256,digest)
    const reference = manifest(commits.at(-1).receipt)
    const status = lens.compareReceipts(reference,manifest({size:bytes.length,sha256:digest})).rows[0].status
    assert(['same','changed'].includes(status))
    assert.equal(lens.compareReceipts(reference,manifest({size:bytes.length})).rows[0].status,'uncertain')
    const answer = (commits.length > 1 ? 'many' : 'one') + (status === 'same' ? 'Same' : 'Changed')
    drill.act('ledger')
    assert.equal(drill.view().stage,'investigate')
    drill.act('hash')
    drill.act(answer)
    assert.equal(drill.view().correct,true)
    seen.push(answer)
    drill.act('variant')
  }
  assert.deepEqual(seen,['oneChanged','manySame','oneSame'])
})

test('Trace Studio reconstructs all six runs for each frozen Route Race map', () => {
  const {decode} = require('./route-race/experiment.js')
  const {rows} = require('./route-race/study/results.json')
  assert.equal(rows.length,108)
  for (const row of rows) {
    const experiment = decode(row.code)
    const loaded = importer.parse(exporter.stringify(experiment))
    assert.equal(loaded.seed,row.seed)
    assert.deepEqual(loaded.grid,experiment.grid)
    for (const mode of ['uniform','weighted']) {
      for (const kind of ['bfs','dijkstra','astar']) {
        const {cost,visited,path} = loaded.runs[mode][kind]
        const reached = path.length > 0
        assert.equal(reached,row.reachable,row.id)
        assert.deepEqual({
          cost, steps:reached ? path.length-1 : null,
          visited:visited.length, expanded:visited.length-Number(reached)
        },row[mode][kind],row.id+' '+mode+' '+kind)
      }
    }
  }
})

test('Every static experiment code reconstructs its map, pricing and exact replay', () => {
  const {decode} = require('./route-race/experiment.js')
  const {rows} = require('./route-race/study/results.json')
  const {renderSVG} = require('./trace-studio/route-static.js')
  const seen = new Set()
  for(const row of rows){
    const exp = decode(row.code)
    const original = exporter.stringify(exp)
    const id = row.id.toLowerCase()
    const bundled = ['r010','r011'].includes(id)
    if(bundled) assert.equal(read('trace-studio/examples/'+id+'.json'),original)
    for(const mode of ['uniform','weighted']){
      const weighted = mode === 'weighted'
      const expected = exporter.stringify({...exp,weighted})
      for(const layout of ['wide','tall']){
        const svg = renderSVG(original,mode,layout)
        const text = svg.match(/<text id="rr1"[^>]*>(.*?)<\/text>/s)[1].replace(/<[^>]+>/g,'')
        assert.equal(text.length,115)
        const decoded = decode(text)
        assert.equal(decoded.weighted,weighted)
        assert.equal(exporter.stringify(decoded),expected,row.id+' '+mode+' '+layout)
        if(bundled && weighted && (layout==='wide' || id==='r010')){
          const suffix = layout==='wide' ? '' : '-tall'
          assert.equal(read('trace-studio/examples/'+id+'-weighted'+suffix+'.svg'),svg)
        }
        seen.add([row.id,mode,layout].join('/'))
      }
    }
  }
  assert.equal(seen.size,432)
})
