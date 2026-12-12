'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');
const { verify, report } = require('../study/report.cjs');
verify();
const cohort = require('../study/cohort.js');
const { decode } = require('../experiment.js');
const { measure, summarize } = require('../study/analysis.js');
const rows = measure();
const read = file => fs.readFileSync(join(__dirname, '..', file), 'utf8');
const modes = ['uniform', 'weighted'];
const kinds = ['bfs', 'dijkstra', 'astar'];

test('every first draw enters once, barriers are separate, and mode changes preserve the terrain', () => {
  assert.equal(rows.length, 108);
  assert.equal(new Set(rows.map(row => row.seed)).size, rows.length);
  assert.equal(new Set(rows.map(row => JSON.stringify(decode(row.code).grid.cells))).size, rows.length);
  assert.deepEqual(rows.map(({ id, seed, group, code }) => ({ id, seed, group, code })), cohort);
  rows.forEach((row, index) => {
    const barrier = index >= 96;
    assert.equal(row.group, barrier ? 'barrier' : 'raw');
    assert.equal(row.seed, 2026121300 + index);
    const input = decode(row.code);
    assert.equal(input.seed, row.seed);
    if (barrier) {
      assert.equal(row.reachable, false);
      for (let i = 11; i < 345; i += 23) assert.equal(input.grid.cells[i], 0);
    }
    for (const field of ['steps', 'visited', 'expanded']) {
      assert.equal(row.uniform.bfs[field], row.weighted.bfs[field]);
    }
  });
});

// Bellman-Ford-style full-grid sweeps give a third check without any frontier,
// tie ordering, parent chain, or reliance on the engine's neighbor routine.
function distances({ cells, cols, start }, weighted) {
  const distance = Array(cells.length).fill(Infinity);
  distance[start] = 0;
  let changed;
  do {
    changed = false;
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i]) continue;
      const best = Math.min(
        i % cols === 0 ? Infinity : distance[i - 1],
        (i + 1) % cols === 0 ? Infinity : distance[i + 1],
        distance[i - cols] ?? Infinity,
        distance[i + cols] ?? Infinity
      ) + (weighted ? cells[i] : 1);
      if (distance[i] > best) { distance[i] = best; changed = true; }
    }
  } while (changed);
  return distance;
}

test('independent fixed-point distances verify both objectives and every unreachable component', () => {
  for (const row of rows) {
    const { grid } = decode(row.code);
    const steps = distances(grid, false);
    const weighted = distances(grid, true);
    const reachable = Number.isFinite(steps[grid.goal]);
    assert.equal(row.reachable, reachable);
    for (const mode of modes) {
      for (const kind of kinds) {
        const run = row[mode][kind];
        assert.equal(run.expanded, run.visited - Number(reachable));
        if (!reachable) {
          assert.equal(run.cost, null);
          assert.equal(run.steps, null);
          assert.equal(run.expanded, steps.filter(Number.isFinite).length);
        } else {
          if (kind === 'bfs' || mode === 'uniform') assert.equal(run.steps, steps[grid.goal]);
          if (mode === 'uniform') assert.equal(run.cost, run.steps);
          else if (kind !== 'bfs') assert.equal(run.cost, weighted[grid.goal]);
          assert.ok(run.steps >= steps[grid.goal]);
          assert.ok(run.visited >= run.steps + 1);
        }
      }
    }
  }
});

test('each report denominator matches its group, including null costs for inaccessible goals', () => {
  const raw = rows.filter(row => row.group === 'raw');
  const groups = {
    raw, reachable: raw.filter(row => row.reachable), unreachable: raw.filter(row => !row.reachable),
    barrier: rows.filter(row => row.group === 'barrier')
  };
  const data = report();
  assert.equal(data.schema, 'route-race/seed-study-v1');
  assert.equal(read('study/results.json'), JSON.stringify(data, null, 2) + '\n');
  assert.deepEqual(data.rows, rows);
  for (const [group, selection] of Object.entries(groups)) {
    const n = selection.filter(row => row.reachable).length;
    for (const mode of modes) {
      const summary = data.summaries[group][mode];
      assert.equal(summary.total, selection.length);
      assert.equal(summary.reachable, n);
      for (const kind of kinds) {
        const result = summary.algorithms[kind];
        assert.equal(result.cost.n, n);
        assert.equal(result.steps.n, n);
        assert.equal(result.expanded.n, selection.length);
        if (!n) assert.deepEqual(result.cost, { n: 0, mean: null, median: null });
      }
      assert.deepEqual(summary.pairs.map(({ left, right }) => [left, right]),
        [['bfs', 'dijkstra'], ['bfs', 'astar'], ['dijkstra', 'astar']]);
      for (const pair of summary.pairs) {
        for (const metric of ['cost', 'expanded']) {
          const diffs = selection.filter(row => row[mode][pair.left][metric] !== null)
            .map(row => row[mode][pair.left][metric] - row[mode][pair.right][metric]);
          assert.deepEqual(pair[metric], {
            n: metric === 'cost' ? n : selection.length,
            less: diffs.filter(value => value < 0).length,
            equal: diffs.filter(value => !value).length,
            greater: diffs.filter(value => value > 0).length
          });
        }
      }
    }
  }
});

test('statistics retain fractions, even and odd medians, paired ties and null denominators', () => {
  function example(id, a, b, expanded) {
    const item = cost => ({ cost, steps: cost, expanded });
    return { id, group: 'raw', reachable: a !== null, uniform: {
      bfs: item(a), dijkstra: item(b), astar: item(b)
    }};
  }
  const selection = [example('a', 11, 9, 12), example('b', null, null, 1),
    example('c', 2, 3, 7), example('d', 3, 3, 8)];
  const summary = summarize(selection, 'uniform');
  assert.deepEqual(summary.algorithms.bfs.cost, { n: 3, mean: 16 / 3, median: 3 });
  assert.deepEqual(summary.algorithms.bfs.expanded, { n: 4, mean: 7, median: 7.5 });
  assert.deepEqual(summary.pairs[0].cost, { n: 3, less: 1, equal: 1, greater: 1 });
  const empty = summarize([], 'weighted');
  assert.deepEqual(empty.algorithms.astar.steps, { n: 0, mean: null, median: null });
  assert.deepEqual(empty.pairs[2].expanded, { n: 0, less: 0, equal: 0, greater: 0 });
});

test('invalid selections and inconsistent reachability fail instead of losing observations', () => {
  assert.throws(() => summarize([], 'other'), /模式/);
  assert.throws(() => summarize([rows[0], rows[0]], 'uniform'), /重复/);
  assert.throws(() => summarize(rows, 'weighted'), /分开/);
  const invalid = structuredClone(rows[0]);
  invalid.reachable = !invalid.reachable;
  assert.throws(() => summarize([invalid], 'weighted'), /可达性/);
});

test('standalone script reproduces the report and detects a corrupt visit or cost', () => {
  const browser = vm.createContext({});
  for (const file of ['engine.js', 'experiment.js', 'replay.js', 'study/cohort.js', 'study/analysis.js']) {
    vm.runInContext(read(file), browser);
  }
  assert.deepEqual(structuredClone(browser.RouteStudy.measure()), rows);
  const original = browser.RouteReplay.generate;
  for (const change of [
    run => { run.visited.push(162); },
    run => { run.cost = run.cost === null ? 0 : null; }
  ]) {
    browser.RouteReplay.generate = input => {
      const data = original(input);
      change(data.runs.weighted.astar);
      return data;
    };
    assert.throws(() => browser.RouteStudy.measure(), /不一致/);
  }
});

test('the default CLI validates the deterministic report without rewriting it', () => {
  const file = join(__dirname, '../study/results.json');
  const before = fs.statSync(file, { bigint: true }).mtimeNs;
  const result = spawnSync(process.execPath, [join(__dirname, '../study/report.cjs')], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /SHA-256 [0-9a-f]{64}/);
  assert.equal(fs.statSync(file, { bigint: true }).mtimeNs, before);
});
