// Independent reader for Route Race replay-v1. No runtime dependency on the producer.
(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else root.TraceRoute = api
})(globalThis, function () {
  'use strict'
  const cols = 23, rows = 15, size = cols * rows
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
  const presets = ['detour', 'random', 'maze', 'blank']
  const modes = ['uniform', 'weighted']
  const methods = ['bfs', 'dijkstra', 'astar']
  const units = {cost:'points', visited:'nodes', steps:'steps', round:'rounds'}

  function read(token) {
    let value = 0
    for (const char of token) value = value * 64 + alphabet.indexOf(char)
    return value
  }

  // CRC-32 catches copying errors. Validation of the actual results happens separately.
  function decode(code, mode) {
    if (typeof code !== 'string' || code.length !== 115 ||
        !/^RR1\.[A-Za-z0-9_-]{11}\.[A-Za-z0-9_-]{92}\.[A-Za-z0-9_-]{6}$/.test(code)) {
      throw new Error('实验码格式有误，请提供完整的 RR1 实验码。')
    }
    const [, header, terrain, sum] = code.split('.')
    let crc = -1
    for (const char of code.slice(0,-7)) {
      crc ^= char.charCodeAt(0)
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb88320)
    }
    if ((~crc >>> 0) !== read(sum)) throw new Error('实验码校验失败，请重新导出回放。')
    const flags = read(header[0])
    const seed = read(header.slice(1,7))
    if (flags > 7 || seed > 0xffffffff) throw new Error('实验码中的预设或种子无效。')
    if ((flags >= 4) !== (mode === 'weighted')) throw new Error('实验码的权重开关与回放组别不符。')
    const start = read(header.slice(7,9)), goal = read(header.slice(9))
    const cells = []
    for (let pos = 0; pos < terrain.length; pos += 4) {
      const word = read(terrain.slice(pos,pos+4)).toString(3).padStart(15,'0')
      if (word.length !== 15) throw new Error('实验码含无效地形。')
      for (const digit of word) cells.push([0,1,5][digit])
    }
    if (start === goal || cells[start] !== 1 || cells[goal] !== 1) {
      throw new Error('实验码的起终点必须是两个不同的普通格。')
    }
    return {grid:{cols,rows,cells,start,goal}, preset:presets[flags % 4], seed}
  }

  // Scan a small insertion-ordered set instead of relying on the producer's heap.
  // Equal f scores prefer smaller h, then earlier insertion. BFS uses unit g steps.
  function recompute({cells,start,goal}, mode, method) {
    const price = cells.map(c => mode === 'uniform' && c ? 1 : c)
    const h = cells.map((_,i) => method === 'astar'
      ? Math.abs(i % cols - goal % cols) + Math.abs(Math.floor(i / cols) - Math.floor(goal / cols))
      : 0)
    const distance = Array(size).fill(Infinity), previous = Array(size).fill(-1)
    const open = new Set([start]), visited = []
    distance[start] = 0
    while (open.size) {
      let best = -1, score = Infinity
      for (const id of open) {
        const f = distance[id] + h[id]
        if (f < score || (f === score && h[id] < h[best])) {
          best = id
          score = f
        }
      }
      open.delete(best)
      visited.push(best)
      if (best === goal) {
        const path = []
        let cost = 0
        for (let id = goal; id !== start; id = previous[id]) {
          path.push(id)
          cost += price[id]
        }
        path.push(start)
        return {visited, path:path.reverse(), cost}
      }
      const x = best % cols
      const adjacent = [x + 1 < cols ? best+1 : -1, best+cols, x ? best-1 : -1, best-cols]
      for (const id of adjacent) {
        if (!price[id]) continue
        const candidate = distance[best] + (method === 'bfs' ? 1 : price[id])
        if (candidate >= distance[id]) continue
        distance[id] = candidate
        previous[id] = best
        open.delete(id) // An improved candidate gets a fresh position in tie order.
        open.add(id)
      }
    }
    return {visited, path:[], cost:null}
  }

  const equalArray = (actual, expected) => Array.isArray(actual) &&
    actual.length === expected.length && actual.every((v,i) => v === expected[i])

  function parse(text) {
    if (typeof text !== 'string' || text.length > 65536 || new TextEncoder().encode(text).length > 65536) {
      throw new Error('回放必须是 64 KiB 以内的 JSON 文本。')
    }
    let data
    try { data = JSON.parse(text) } catch { throw new Error('无法解析回放 JSON。') }
    let fieldCount = 0
    function fields(obj, names, label) {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj) || Object.keys(obj).length !== names.length ||
          names.some(name => !Object.prototype.hasOwnProperty.call(obj,name))) {
        throw new Error(label + '字段不完整或含额外字段。')
      }
      fieldCount += names.length
    }
    fields(data, ['schema','units','codes','runs'], '回放')
    if (data.schema !== 'route-race/replay-v1') throw new Error('仅支持 route-race/replay-v1 回放。')
    fields(data.units, Object.keys(units), '单位')
    if (Object.keys(units).some(k => data.units[k] !== units[k])) throw new Error('回放单位与协议不符。')
    fields(data.codes, modes, '实验码')
    fields(data.runs, modes, '运行记录')
    const first = decode(data.codes.uniform, 'uniform')
    const {grid, preset, seed} = decode(data.codes.weighted, 'weighted')
    if (first.preset !== preset || first.seed !== seed || first.grid.start !== grid.start ||
        first.grid.goal !== grid.goal || !equalArray(first.grid.cells,grid.cells)) {
      throw new Error('等权和加权两组必须使用同一预设、种子、地形与起终点。')
    }
    let maxRound = 0
    for (const mode of modes) {
      fields(data.runs[mode], methods, '算法')
      for (const method of methods) {
        const run = data.runs[mode][method]
        const label = (mode === 'uniform' ? '等权' : '加权') + ' ' +
          ({bfs:'BFS',dijkstra:'Dijkstra',astar:'A*'})[method]
        fields(run, ['visited','path','cost'], label)
        const expected = recompute(grid, mode, method)
        if (run.cost !== expected.cost || !equalArray(run.visited,expected.visited) ||
            !equalArray(run.path,expected.path)) {
          throw new Error(label + ' 的访问顺序、路径或代价与复算结果不符。')
        }
        maxRound = Math.max(maxRound, run.visited.length)
      }
    }
    // JSON.parse keeps only the last value for duplicate keys. Count field separators
    // outside strings to reject repeats, including names written with JSON escapes.
    let separators = 0
    for (const token of text.matchAll(/"(?:[^"\\]|\\.)*"|:/g)) if (token[0] === ':') separators++
    if (separators !== fieldCount) throw new Error('回放含有重复字段。')
    return {grid,preset,seed,codes:data.codes,runs:data.runs,units:data.units,maxRound}
  }

  return {parse}
})
