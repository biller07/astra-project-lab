'use strict'

// Self-contained audit of the weighted examples. Only the two local JSON files
// are inputs. No released solver, generated metrics or selections drive the search.
const test = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {createHash} = require('node:crypto')
const {gzipSync} = require('node:zlib')
const evidence = require('./evidence.json')
const selection = readFileSync(require.resolve('./selection.json'))
const rules = JSON.parse(selection)

const cols = 23, rows = 15, start = 162, goal = 182
const ids = Array.from({length:cols*rows},(_,i) => i)
const x = i => i % cols, y = i => Math.floor(i/cols)
const distance = (a,b) => Math.abs(x(a)-x(b)) + Math.abs(y(a)-y(b))
const adjacent = ids.map(i => [i+1,i+cols,i-1,i-cols]
  .filter(j => j >= 0 && j < ids.length && distance(i,j) === 1))

// Direct nth draw of Mulberry32. Retain the first grid even when disconnected.
function terrain(seed,barrier) {
  return ids.map(i => {
    if (i === start || i === goal) return 1
    if (barrier && x(i) === 11) return 0
    const s = (seed + (i+1)*0x6d2b79f5) >>> 0
    const a = Math.imul(s ^ (s >>> 15),s | 1)
    const b = a ^ (a + Math.imul(a ^ (a >>> 7),a | 61))
    const r = ((b ^ (b >>> 14)) >>> 0) / 2**32
    return r < 0.24 ? 0 : r < 0.43 ? 5 : 1
  })
}

function checkCode({code,grid,seed}) {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
  const value = token => [...token].reduce((n,c) => n*64 + chars.indexOf(c),0)
  assert.match(code,/^RR1\.5[\w-]{10}\.[\w-]{92}\.[\w-]{6}$/)
  const [,header,body,crc] = code.split('.')
  assert.deepEqual([value(header.slice(1,7)),value(header.slice(7,9)),value(header.slice(9))],[seed,start,goal])
  const packed = body.match(/.{4}/g).map(word => value(word).toString(3).padStart(15,'0')).join('')
  assert.deepEqual([...packed].map(d => [0,1,5][d]),grid.cells)
  const gzip = gzipSync(code.slice(0,-7)) // The gzip trailer stores the CRC-32.
  assert.equal(value(crc),gzip.readUInt32LE(gzip.length-8))
}

test('frozen rules, release and 108 distinct first-draw RR1 grids',() => {
  const hash = createHash('sha256').update(selection).digest('hex')
  assert.equal(hash,'7f970d7f329efe28afd79662fa6c27d79d16b724d8552a81150f05232575ebf4')
  assert.equal(evidence.selectionSha256,hash)
  assert.equal(evidence.release,rules.release)
  assert.equal(evidence.commit.slice(0,7),rules.revision)
  assert.equal(evidence.maps.length,108)
  assert.equal(new Set(evidence.maps.map(m => m.grid.cells.join(''))).size,108)
  for (const [i,map] of evidence.maps.entries()) {
    const barrier = i >= 96, seed = 2026121300 + i
    const id = (barrier ? 'B' : 'R') + String(barrier ? i-95 : i+1).padStart(3,'0')
    assert.deepEqual([map.id,map.seed,map.group],[id,seed,barrier ? 'barrier' : 'raw'])
    assert.deepEqual(map.grid,{cols,rows,start,goal,cells:terrain(seed,barrier)},id)
    checkCode(map)
  }
})

// Bellman-Ford relaxation gives an independent optimum for every walkable cell.
function optimum(cells,unit) {
  const d = ids.map(i => i === start ? 0 : Infinity)
  let changed
  do {
    changed = false
    for (const i of ids) {
      if (!cells[i]) continue
      const via = Math.min(...adjacent[i].map(j => d[j])) + (unit ? 1 : cells[i])
      if (via < d[i]) { d[i] = via; changed = true }
    }
  } while (changed)
  return d
}

// Keep all incoming proposals. A stable sort retains the first proposal on an
// exact tie. Count only actual neighbor enumerations, never stale proposals.
function search(cells,method,best) {
  const parent = new Map()
  const queue = [{id:start,from:-1,g:0,h:0}]
  let expanded = 0
  while (queue.length) {
    queue.sort((a,b) => (a.g+a.h)-(b.g+b.h) || a.h-b.h)
    const {id,from,g} = queue.shift()
    if (parent.has(id)) continue
    assert.equal(g,best[id])
    parent.set(id,from)
    if (id === goal) break
    expanded++
    for (const next of adjacent[id]) {
      if (!cells[next] || parent.has(next)) continue
      const h = method === 'astar' ? distance(next,goal) : 0
      queue.push({id:next,from:id,g:g + (method === 'bfs' ? 1 : cells[next]),h})
    }
  }
  const visited = [...parent.keys()]
  const reachable = Number.isFinite(best[goal])
  assert.equal(parent.has(goal),reachable)
  assert.equal(expanded,visited.length - Number(reachable))
  if (!reachable) {
    assert.equal(visited.length,best.filter(Number.isFinite).length)
    return {visited,expanded,path:[],steps:null,cost:null,sand:null}
  }
  const path = []
  for (let i = goal; i !== -1; i = parent.get(i)) path.unshift(i)
  const steps = path.length-1
  const sand = path.slice(1).filter(i => cells[i] === 5).length
  const cost = path.slice(1).reduce((sum,i) => sum + cells[i],0)
  assert.equal(cost,steps+4*sand)
  assert.equal(method === 'bfs' ? steps : cost,best[goal])
  return {visited,expanded,path,steps,cost,sand}
}

function audit({id,group,grid:{cells},runs}) {
  const steps = optimum(cells,true), costs = optimum(cells,false)
  const reachable = Number.isFinite(costs[goal])
  assert.equal(Number.isFinite(steps[goal]),reachable,id)
  if (group === 'barrier') assert.equal(reachable,false,id)
  const bfs = search(cells,'bfs',steps)
  const dijkstra = search(cells,'dijkstra',costs)
  const astar = search(cells,'astar',costs)
  assert.deepEqual(runs,{bfs,dijkstra,astar},id)
  return {id,group,reachable,bfs,dijkstra,astar}
}

let checked
const verified = () => (checked ??= evidence.maps.map(audit))

test('324 paths, visit orders, expansions, charged sand entries, nulls and optima',() => {
  assert.equal(verified().length,108)
})

test('all and only qualifying raw IDs, in order, with first qualifying scene per rule',t => {
  const matches = {split:[],tie:[],blocked:[]}
  const raw = verified().filter(row => row.group === 'raw').sort((a,b) => a.id.localeCompare(b.id))
  assert.equal(raw.length,96)
  for (const {id,reachable,bfs:b,dijkstra:d,astar:a} of raw) {
    if (!reachable) { matches.blocked.push(id); continue }
    if (b.steps < d.steps && d.steps < a.steps && b.cost > d.cost && d.cost === a.cost &&
        a.expanded < b.expanded && a.expanded < d.expanded) matches.split.push(id)
    if (b.steps === d.steps && d.steps === a.steps && b.cost === d.cost && d.cost === a.cost &&
        new Set([b.expanded,d.expanded,a.expanded]).size === 3) matches.tie.push(id)
  }
  assert.deepEqual(evidence.matches,matches)
  for (const {key} of rules.cases) {
    assert.ok(matches[key].length > 0,key)
    t.diagnostic(key + ' first ' + matches[key][0] + ' | all ' + matches[key].join(', '))
  }
})
