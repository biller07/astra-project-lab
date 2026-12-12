'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { generate, solve } = require('../engine.js');
const kinds = ['bfs', 'dijkstra', 'astar'];

// Independent oracle: relax distances from the four adjacent squares until stable.
// It uses neither the engine's neighbor helper nor any queue or priority ordering.
function reference(grid, weighted) {
  const { cells, cols, start } = grid;
  const dist = Array(cells.length).fill(Infinity);
  dist[start] = 0;
  let changed;
  do {
    changed = false;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] === 0) continue;
      const best = Math.min(
        dist[i - cols] ?? Infinity,
        dist[i + cols] ?? Infinity,
        i % cols === 0 ? Infinity : dist[i - 1],
        (i + 1) % cols === 0 ? Infinity : dist[i + 1]
      );
      const value = best + (weighted ? cells[i] : 1);
      if (value < dist[i]) {
        changed = true;
        dist[i] = value;
      }
    }
  } while (changed);
  return dist;
}

function checkSolutions(grid) {
  const { cells, cols, start, goal } = grid;
  const steps = reference(grid, false), costs = reference(grid, true);
  const before = { ...grid, cells: [...cells] };
  Object.freeze(cells);
  Object.freeze(grid);
  for (const kind of kinds) {
    const { path, visited, cost } = solve(grid, kind);
    const seen = new Set(visited);
    assert.equal(visited[0], start);
    assert.equal(seen.size, visited.length);
    for (const i of seen) assert.ok(Number.isFinite(steps[i]));
    if (steps[goal] === Infinity) {
      assert.deepEqual(path, []);
      assert.equal(cost, null);
      assert.equal(visited.length, steps.filter(Number.isFinite).length);
      continue;
    }
    assert.equal(visited.at(-1), goal);
    assert.equal(path[0], start);
    assert.equal(path.at(-1), goal);
    assert.equal(new Set(path).size, path.length);
    let sum = 0;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      assert.ok(seen.has(b));
      assert.equal(Math.abs(a % cols - b % cols) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols)), 1);
      sum += cells[b];
    }
    assert.equal(cost, sum);
    if (kind === 'bfs') assert.equal(path.length - 1, steps[goal]);
    else assert.equal(cost, costs[goal]);
  }
  assert.deepEqual(grid, before);
}

test('replay the default comparison in steps, cost and expanded nodes', () => {
  const grid = generate();
  checkSolutions(grid);
  assert.deepEqual(kinds.map(kind => {
    const { path, cost, visited } = solve(grid, kind);
    return [path.length - 1, cost, visited.length];
  }), [[20, 40, 229], [26, 26, 266], [26, 26, 57]]);
  assert.deepEqual(generate('detour', 17), grid);
});

test('deterministic ties: clockwise from right, then FIFO, A* prefers smaller h', () => {
  const grid = { cols: 3, rows: 3, cells: Array(9).fill(1), start: 0, goal: 8 };
  const path = [0, 1, 2, 5, 8];
  const visited = [0, 1, 3, 2, 4, 6, 5, 7, 8];
  for (const kind of ['bfs', 'dijkstra']) assert.deepEqual(solve(grid, kind), { path, visited, cost: 4 });
  assert.deepEqual(solve(grid, 'astar'), { path, visited: path, cost: 4 });
});

test('no wrapping at row edges, no diagonal movement, all reachable cells counted', () => {
  checkSolutions({ cols: 3, rows: 2, cells: [1, 1, 1, 1, 0, 0], start: 2, goal: 3 });
  checkSolutions({ cols: 2, rows: 2, cells: [1, 0, 0, 5], start: 0, goal: 3 });
  checkSolutions({ cols: 3, rows: 2, cells: [0, 1, 1, 5, 0, 0], start: 2, goal: 3 });
});

test('charge the goal but not the start, even for a zero-step route', () => {
  checkSolutions({ cols: 1, rows: 1, cells: [5], start: 0, goal: 0 });
  checkSolutions({ cols: 1, rows: 3, cells: [5, 1, 5], start: 2, goal: 0 });
  checkSolutions({ cols: 3, rows: 1, cells: [1, 1, 5], start: 2, goal: 0 });
});

test('a seeded board is portable and independent of previous generations', () => {
  const hashes = {
    random: '4df6b737f9b5d925c399c1eb3e8aa18de1a013d9c20e06ee695970e8837e2cdc',
    maze: '129e0f83783e826c08bdebbb05a89a6ea182a2a223f5327b82b86e0e48158ae2'
  };
  for (const preset of Object.keys(hashes)) {
    const board = generate(preset, 42);
    assert.equal(createHash('sha256').update(board.cells.join('')).digest('hex'), hashes[preset]);
    assert.notDeepEqual(generate(preset, 0), board);
    assert.deepEqual(generate(preset, 42), board);
  }
  const edited = generate();
  edited.cells[0] = 0;
  assert.equal(generate().cells[0], 1);
});

test('generated boards are solvable and match the reference for 66 seeds', () => {
  for (const preset of ['random', 'maze']) {
    for (const seed of [...Array.from({ length: 64 }, (_, i) => i), 0x80000000, 0xffffffff]) {
      const grid = generate(preset, seed);
      assert.equal(grid.cols, 23);
      assert.equal(grid.rows, 15);
      assert.equal(grid.cells.length, 345);
      assert.ok(Number.isFinite(reference(grid, true)[grid.goal]));
      checkSolutions(grid);
    }
  }
  const blank = generate('blank');
  assert.ok(blank.cells.every(value => value === 1));
  checkSolutions(blank);
});

test('independent random small grids, including disconnected components and arbitrary endpoints', () => {
  let state = 927;
  function randomInt(n) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 4294967296 * n);
  }
  for (let i = 0; i < 500; i++) {
    const cols = 1 + randomInt(12), rows = 1 + randomInt(12);
    const cells = Array.from({ length: cols * rows }, () => [0, 0, 1, 1, 1, 5, 5][randomInt(7)]);
    const start = randomInt(cells.length), goal = randomInt(cells.length);
    cells[start] ||= 1;
    cells[goal] ||= 1;
    checkSolutions({ cols, rows, cells, start, goal });
  }
});

test('invalid grids, unknown names, and invalid seeds fail explicitly', () => {
  const grid = { cols: 2, rows: 1, cells: [1, 1], start: 0, goal: 1 };
  for (const patch of [
    { start: -1 }, { goal: 2 }, { goal: 0.5 }, { cols: 0 }, { rows: 1.5 },
    { cells: [1] }, { cells: [1, 0] }, { cells: [1, -1] }, { cells: [1, '5'] },
    { cells: Array(2) }
  ]) assert.throws(() => solve({ ...grid, ...patch }, 'bfs'));
  assert.throws(() => solve(grid, 'unknown'), RangeError);
  assert.throws(() => generate('unknown'), RangeError);
  for (const seed of [-1, 0x100000000, 0.5, NaN, '2']) {
    assert.throws(() => generate('maze', seed), RangeError);
  }
});

test('same walls, different costs: the step-optimal route stops being cheapest', () => {
  const weighted = generate('detour');
  const uniform = { ...weighted, cells: weighted.cells.map(c => c === 5 ? 1 : c) };
  const original = solve(uniform, 'bfs');
  for (const kind of kinds) {
    assert.deepEqual(solve(uniform, kind).path, original.path);
    assert.equal(solve(uniform, kind).cost, 20);
  }
  assert.deepEqual(solve(weighted, 'bfs').path, original.path);
  assert.equal(original.path.filter(id => weighted.cells[id] === 5).length, 5);
  for (const kind of ['dijkstra', 'astar']) {
    assert.equal(solve(weighted, kind).path.filter(id => weighted.cells[id] === 5).length, 0);
  }
});

test('the standalone browser script exposes the same replay as CommonJS', () => {
  const vm = require('node:vm');
  const source = require('node:fs').readFileSync(require.resolve('../engine.js'), 'utf8');
  const browser = {};
  browser.window = browser;
  vm.runInNewContext(source, browser);
  const engine = browser.window.RouteEngine;
  for (const kind of kinds) {
    const result = engine.solve(engine.generate('random', 9001), kind);
    assert.deepEqual(structuredClone(result), solve(generate('random', 9001), kind));
  }
});

test('demo codes replay exactly the same terrain with two pricing rules', () => {
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const { decode } = require('../experiment.js');
  for (const weighted of [true, false]) {
    const file = weighted ? 'weighted.txt' : 'uniform.txt';
    const experiment = decode(readFileSync(join(__dirname,'../examples',file),'utf8').trim());
    assert.deepEqual(experiment, {grid:generate(),preset:'detour',seed:42,weighted});
    const { grid } = experiment;
    if (!weighted) grid.cells = grid.cells.map(c => c ? 1 : 0);
    const replay = kinds.map(kind => {
      const r = solve(grid,kind);
      return [r.cost,r.visited.length,r.path.length-1];
    });
    assert.deepEqual(replay, weighted ? [[40,229,20],[26,266,26],[26,57,26]]
      : [[20,229,20],[20,229,20],[20,21,20]]);
  }
});
