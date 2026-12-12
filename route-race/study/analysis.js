// Route Race · MIT · See LICENSE
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./cohort.js'), require('../experiment.js'), require('../replay.js'));
  } else {
    root.RouteStudy = factory(root.RouteCohort, root.RouteExperiment, root.RouteReplay);
  }
})(globalThis, function (cohort, experiment, replay) {
  'use strict';
  const kinds = ['bfs', 'dijkstra', 'astar'];
  const pairs = [['bfs', 'dijkstra'], ['bfs', 'astar'], ['dijkstra', 'astar']];
  const modes = ['uniform', 'weighted'];
  const moves = [[1, 0], [0, 1], [-1, 0], [0, -1]];

  // Independently check every dequeue, predecessor and cost. The reference uses
  // a linear scan of unique candidates. Map insertion order resolves exact ties.
  function audit(grid, mode, kind, run, label) {
    const { start, goal, cols, rows, cells } = grid;
    const charge = id => mode === 'weighted' ? cells[id] : 1;
    const g = Array(cells.length).fill(Infinity);
    const previous = Array(cells.length).fill(-1);
    const open = new Map([[start, { id: start, f: 0, h: 0 }]]);
    const fail = () => { throw new Error(label + ' 的回放与独立复算不一致。'); };
    g[start] = 0;
    let expanded = 0, visited = 0, cost = null, steps = null;
    while (open.size) {
      let best;
      for (const item of open.values()) {
        if (!best || item.f < best.f || (item.f === best.f && item.h < best.h)) best = item;
      }
      const { id } = best;
      open.delete(id);
      if (run.visited[visited++] !== id) fail();
      if (id === goal) {
        cost = 0;
        steps = 0;
        for (let p = goal; p !== -1; p = previous[p]) {
          if (run.path[run.path.length - 1 - steps] !== p) fail();
          if (p !== start) { cost += charge(p); steps++; }
        }
        break;
      }
      expanded++;
      for (const [dx, dy] of moves) {
        const x = id % cols + dx, y = Math.floor(id / cols) + dy;
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const next = y * cols + x;
        if (cells[next] === 0) continue;
        const distance = g[id] + (kind === 'bfs' ? 1 : charge(next));
        if (distance >= g[next]) continue;
        const h = kind === 'astar'
          ? Math.abs(x - goal % cols) + Math.abs(y - Math.floor(goal / cols)) : 0;
        g[next] = distance;
        previous[next] = id;
        open.delete(next); // A shorter route receives a new insertion position.
        open.set(next, { id: next, f: distance + h, h });
      }
    }
    if (run.cost !== cost || run.path.length !== (steps === null ? 0 : steps + 1) ||
        run.visited.length !== visited || expanded !== visited - Number(cost !== null)) fail();
    return { cost, steps, visited, expanded };
  }

  function measure() {
    if (cohort.length !== 108) throw new Error('冻结样本数量不符。');
    return cohort.map(({ id, seed, group, code }, i) => {
      const barrier = i >= 96;
      const expectedId = (barrier ? 'B' : 'R') + String(barrier ? i - 95 : i + 1).padStart(3, '0');
      const input = experiment.decode(code);
      const { grid } = input;
      if (id !== expectedId || group !== (barrier ? 'barrier' : 'raw') ||
          seed !== 2026121300 + i || input.seed !== seed || input.preset !== 'random' ||
          !input.weighted || grid.start !== 162 || grid.goal !== 182 ||
          (barrier && grid.cells.some((cell, index) => index % 23 === 11 && cell !== 0))) {
        throw new Error(expectedId + ' 的地图不符合冻结方案。');
      }
      const record = replay.generate(input);
      if (record.codes.weighted !== code ||
          record.codes.uniform !== experiment.encode({ ...input, weighted: false })) {
        throw new Error(id + ' 两种模式的地图不一致。');
      }
      const reachable = record.runs.uniform.bfs.cost !== null;
      const row = { id, seed, group, code, reachable };
      for (const mode of modes) {
        row[mode] = {};
        for (const kind of kinds) {
          const run = record.runs[mode][kind];
          if ((run.cost !== null) !== reachable || (barrier && reachable)) {
            throw new Error(id + ' 的可达性不一致。');
          }
          row[mode][kind] = audit(grid, mode, kind, run, [id, mode, kind].join(' '));
        }
      }
      return row;
    });
  }

  function describe(values) {
    const sorted = values.filter(v => v !== null).sort((a, b) => a - b);
    const n = sorted.length;
    if (!n) return { n, mean: null, median: null };
    const mean = sorted.reduce((sum, value) => sum + value, 0) / n;
    const median = (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2;
    return { n, mean, median };
  }

  function summarize(rows, mode) {
    if (!modes.includes(mode)) throw new Error('计费模式无效。');
    const seen = new Set();
    for (const row of rows) {
      if (row.group !== rows[0].group) throw new Error('请将隔断组与主组分开统计。');
      if (seen.has(row.id)) throw new Error('同一地图不能重复计数。');
      seen.add(row.id);
      for (const kind of kinds) {
        const { cost, steps, expanded } = row[mode][kind];
        const count = number => Number.isSafeInteger(number) && number >= 0;
        if (!count(expanded) || (row.reachable ? !count(cost) || !count(steps)
          : cost !== null || steps !== null)) throw new Error(row.id + ' 的指标或可达性无效。');
      }
    }
    const algorithms = {};
    for (const kind of kinds) {
      algorithms[kind] = {};
      for (const metric of ['cost', 'steps', 'expanded']) {
        algorithms[kind][metric] = describe(rows.map(row => row[mode][kind][metric]));
      }
    }
    function compare(left, right, metric) {
      const result = { n: 0, less: 0, equal: 0, greater: 0 };
      for (const row of rows) {
        const a = row[mode][left][metric], b = row[mode][right][metric];
        if (a === null || b === null) continue;
        result.n++;
        result[a < b ? 'less' : a > b ? 'greater' : 'equal']++;
      }
      return result;
    }
    return {
      total: rows.length, reachable: rows.filter(row => row.reachable).length, algorithms,
      pairs: pairs.map(([left, right]) => ({
        left, right, cost: compare(left, right, 'cost'), expanded: compare(left, right, 'expanded')
      }))
    };
  }
  return { measure, summarize };
});
