const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const {readFileSync} = require('node:fs')
const {gzipSync} = require('node:zlib')
const {parse} = require('../route.js')
const demo = require('../examples/route.json')
const blocked = require('../examples/unreachable.json')

function changed(change, original = demo) {
  const data = structuredClone(original)
  change(data)
  return JSON.stringify(data)
}

// Recalculate the checksum with zlib's independent CRC-32 (gzip trailer).
function patch(code, pos, value) {
  const body = code.slice(0,pos) + value + code.slice(pos + value.length,-7)
  const zipped = gzipSync(body)
  let crc = zipped.readUInt32LE(zipped.length-8), sum = ''
  const digits = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
  for (let i = 0; i < 6; i++, crc >>>= 6) sum = digits[crc & 63] + sum
  return body + '.' + sum
}

test('default replay preserves the terrain and verifies six searches', () => {
  const {grid,preset,seed,codes,runs,units,maxRound} = parse(JSON.stringify(demo))
  assert.deepEqual([grid.cols,grid.rows,grid.start,grid.goal,preset,seed,maxRound],
    [23,15,162,182,'detour',42,266])
  assert.equal(grid.cells.length,345)
  assert.deepEqual(new Set(grid.cells), new Set([0,1,5]))
  assert.deepEqual({codes,runs,units}, {codes:demo.codes,runs:demo.runs,units:demo.units})
  const stats = ({visited,path,cost}) => [visited.length,path.length - 1,cost]
  assert.deepEqual(Object.values(runs.uniform).map(stats), [[229,20,20],[229,20,20],[21,20,20]])
  assert.deepEqual(Object.values(runs.weighted).map(stats), [[229,20,40],[266,26,26],[57,26,26]])
})

test('unreachable searches have one visited node, an empty path and a null cost', () => {
  const {grid,runs,maxRound} = parse(JSON.stringify(blocked))
  assert.equal(maxRound,1)
  for (const offset of [1,-1,grid.cols,-grid.cols]) assert.equal(grid.cells[grid.start+offset],0)
  for (const group of Object.values(runs)) {
    for (const trace of Object.values(group)) {
      assert.deepEqual(trace,{visited:[grid.start],path:[],cost:null})
    }
  }
  for (const change of [
    x => x.runs.uniform.bfs.cost = 0,
    x => x.runs.weighted.astar.visited = [],
    x => x.runs.weighted.dijkstra.path = [grid.start]
  ]) assert.throws(() => parse(changed(change,blocked)), /复算/)
})

test('units, shape, duplicate fields and UTF-8 size are checked', () => {
  const text = JSON.stringify(demo)
  for (const input of [null,'null','[','{}',text+'[]']) assert.throws(() => parse(input))
  assert.equal(parse(text.padEnd(65536)).maxRound,266)
  assert.throws(() => parse(text.padEnd(65537)), /64 KiB/)
  assert.throws(() => parse('"'+ '测'.repeat(22000) + '"'), /64 KiB/)
  assert.throws(() => parse(text.replace('"schema":','"sch\\u0065ma":null,"schema":')), /重复/)
  for (const change of [
    x => x.schema = 'route-race/replay-v2',
    x => x.extra = null,
    x => x.codes.obsolete = x.codes.uniform,
    x => x.units.cost = 'ms',
    x => delete x.units.round,
    x => x.units.steps = ['steps'],
    x => x.runs = [],
    x => x.runs.uniform = null,
    x => delete x.runs.weighted.astar,
    x => x.runs.uniform.bfs.time = 0,
    x => x.runs.uniform.dijkstra.cost = '20',
    x => x.runs.uniform.dijkstra.cost = 20.1,
    x => x.runs.weighted.bfs.visited[0] = '162',
    x => x.runs.uniform.astar.path = {}
  ]) assert.throws(() => parse(changed(change)))
})

test('reject incorrect RR1 checksum, switches, metadata and terrain even with matching checksums', () => {
  for (const [code,pattern] of [
    [null,/格式/],
    [demo.codes.weighted+'\n',/格式/],
    [demo.codes.weighted.slice(0,-1)+'_',/校验/],
    [demo.codes.uniform,/权重/],
    [blocked.codes.weighted,/同一/],
    [patch(demo.codes.weighted,4,'5'),/同一/],
    [patch(demo.codes.weighted,10,'a'),/同一/],
    [patch(demo.codes.weighted,11,'00'),/同一/],
    [patch(demo.codes.weighted,13,'00'),/同一/],
    [patch(demo.codes.weighted,4,'8'),/预设/],
    [patch(demo.codes.weighted,5,'400000'),/种子/],
    [patch(demo.codes.weighted,11,'__'),/起终点/],
    [patch(demo.codes.weighted,11,'2s'),/起终点/],
    [patch(demo.codes.weighted,11,'0Q'),/起终点/],
    [patch(demo.codes.weighted,11,'0u'),/起终点/],
    [patch(demo.codes.weighted,16,'____'),/地形/]
  ]) assert.throws(() => parse(changed(x => x.codes.weighted = code)),pattern)
})

test('edited maps can retain any preset and unsigned 32-bit seed', () => {
  for (const [i,preset] of ['detour','random','maze','blank'].entries()) {
    for (const [seed,word] of [[0,'000000'],[4294967295,'3_____']]) {
      const parsed = parse(changed(x => {
        x.codes.uniform = patch(x.codes.uniform,4,i+word)
        x.codes.weighted = patch(x.codes.weighted,4,(i+4)+word)
      }))
      assert.deepEqual([parsed.preset,parsed.seed],[preset,seed])
    }
  }
})

test('reject altered node order, paths and costs in each of six traces', () => {
  for (const mode of ['uniform','weighted']) {
    for (const algorithm of ['bfs','dijkstra','astar']) {
      for (const edit of [
        r => r.visited.splice(1,2,r.visited[2],r.visited[1]),
        r => r.path.splice(1,2,r.path[2],r.path[1]),
        r => r.cost++
      ]) assert.throws(() => parse(changed(x => edit(x.runs[mode][algorithm]))),/复算/)
    }
  }
})

test('browser global needs no dependencies and agrees with the CommonJS implementation', () => {
  const context = vm.createContext({TextEncoder})
  vm.runInContext(readFileSync(require.resolve('../route.js'),'utf8'),context)
  const input = JSON.stringify(demo)
  assert.deepEqual(JSON.parse(JSON.stringify(context.TraceRoute.parse(input))),parse(input))
})
