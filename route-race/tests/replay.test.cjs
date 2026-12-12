'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const engine = require('../engine.js');
const experimentCode = require('../experiment.js');
const replay = require('../replay.js');

function sample(preset = 'detour', seed = 42) {
  return { preset, seed, grid: engine.generate(preset, seed), weighted: true };
}

function checkReplay(input) {
  const original = structuredClone(input);
  Object.freeze(input.grid.cells);
  Object.freeze(input.grid);
  Object.freeze(input);
  const record = replay.generate(input);
  assert.deepEqual(Object.keys(record), ['schema', 'units', 'codes', 'runs']);
  assert.equal(record.schema, 'route-race/replay-v1');
  assert.deepEqual(record.units, { cost: 'points', visited: 'nodes', steps: 'steps', round: 'rounds' });
  assert.deepEqual(Object.keys(record.codes), ['uniform', 'weighted']);
  assert.deepEqual(Object.keys(record.runs), ['uniform', 'weighted']);
  for (const mode of ['uniform', 'weighted']) {
    const weighted = mode === 'weighted';
    const decoded = experimentCode.decode(record.codes[mode]);
    assert.deepEqual(decoded, { ...original, weighted });
    const grid = decoded.grid;
    if (!weighted) grid.cells = grid.cells.map(cell => cell ? 1 : 0);
    const results = record.runs[mode];
    assert.deepEqual(Object.keys(results), ['bfs', 'dijkstra', 'astar']);
    for (const [kind, run] of Object.entries(results)) {
      assert.deepEqual(Object.keys(run), ['visited', 'path', 'cost']);
      assert.deepEqual(run, engine.solve(grid, kind));
      assert.equal(run.visited.length, new Set(run.visited).size);
      assert.equal(run.visited[0], grid.start);
      if (run.cost === null) {
        assert.deepEqual(run.path, []);
        assert.ok(!run.visited.includes(grid.goal));
      } else {
        assert.ok(Number.isInteger(run.cost));
        assert.equal(run.visited.at(-1), grid.goal);
        assert.equal(run.path[0], grid.start);
        assert.equal(run.path.at(-1), grid.goal);
        assert.equal(run.cost, run.path.slice(1).reduce((total, id) => total + grid.cells[id], 0));
        if (!weighted) assert.equal(run.cost, run.path.length - 1);
      }
    }
  }
  const bytes = replay.stringify(input);
  assert.equal(bytes, JSON.stringify(record) + '\n');
  assert.equal(bytes, replay.stringify(input));
  assert.equal(bytes, replay.stringify({ ...input, weighted: !input.weighted, round: 0, speed: 4 }));
  assert.deepEqual(input, original);
  return record;
}

function checkFixture(input, name) {
  const record = checkReplay(input);
  const bytes = fs.readFileSync(path.join(__dirname, '..', 'examples', name));
  assert.deepEqual(bytes, Buffer.from(replay.stringify(input), 'utf8'));
  return record;
}

test('default replay fixture matches a fresh export, with full runs for both modes', () => {
  const { runs } = checkFixture(sample(), 'replay.json');
  const metrics = mode => Object.values(runs[mode]).map(run =>
    [run.path.length - 1, run.cost, run.visited.length]);
  assert.deepEqual(metrics('uniform'), [[20, 20, 229], [20, 20, 229], [20, 20, 21]]);
  assert.deepEqual(metrics('weighted'), [[20, 40, 229], [26, 26, 266], [26, 26, 57]]);
});

test('unreachable fixture leaves only the start accessible in all six runs', () => {
  const input = sample();
  const { cells, cols, start } = input.grid;
  for (const offset of [1, -1, cols, -cols]) cells[start + offset] = 0;
  const { runs } = checkFixture(input, 'unreachable.json');
  for (const mode of Object.values(runs)) {
    for (const run of Object.values(mode)) {
      assert.deepEqual(run, { visited: [start], path: [], cost: null });
    }
  }
});

test('edits and relocated endpoints are preserved even if exported from uniform mode', () => {
  const input = sample('blank', 0xffffffff);
  input.weighted = false;
  Object.assign(input.grid, { start: 0, goal: 4 });
  input.grid.cells[1] = 5;
  input.grid.cells[2] = 5;
  input.grid.cells[24] = 0;
  const { runs } = checkReplay(input);
  assert.equal(runs.uniform.bfs.cost, 4);
  assert.equal(runs.weighted.bfs.cost, 12);
  assert.ok(runs.weighted.astar.cost < runs.weighted.bfs.cost);
});

test('seeded samples reproduce all search outputs without shared state', () => {
  for (const preset of ['maze', 'random']) {
    for (const seed of [0, 42, 0x80000000, 0xffffffff]) {
      const input = sample(preset, seed);
      const record = checkReplay(input);
      record.runs.uniform.bfs.visited.length = 0;
      assert.ok(replay.generate(input).runs.uniform.bfs.visited.length);
    }
  }
});

test('browser export matches the Node fixture byte for byte', () => {
  const browser = {};
  browser.window = browser;
  vm.createContext(browser);
  for (const name of ['engine.js', 'experiment.js', 'replay.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', name), 'utf8'), browser);
  }
  const { RouteEngine, RouteReplay } = browser.window;
  const input = { ...sample(), grid: RouteEngine.generate(), weighted: false };
  assert.equal(RouteReplay.stringify(input), replay.stringify(sample()));
  assert.deepEqual(structuredClone(RouteReplay.generate(input)), replay.generate(sample()));
});
