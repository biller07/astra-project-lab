// Route Race · MIT · See LICENSE
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RouteEngine = factory();
})(globalThis, function () {
  'use strict';

  const COLS = 23, ROWS = 15;
  const START = 7 * COLS + 1, GOAL = 7 * COLS + 21;
  const DETOUR = [
    '.......................',
    '...###.........###.....',
    '.....#....~~...#.......',
    '..~..#...~~~...#..~~~..',
    '..~~...#.........~~~...',
    '...~~..#.~~~~~..#......',
    '.......#.~~~~~..#..##..',
    '.........~~~~~.........',
    '...##....~~~~~..#......',
    '.....#...~~~~~..#..~~..',
    '..~~.#..#####...#...~..',
    '..~..#.............~~..',
    '.......~~....#..###....',
    '..###..~~~...#.........',
    '.......................'
  ].join('');

  // Deterministic clockwise order, also used for two-cell maze carving.
  function neighbors(id, cols, rows, step = 1) {
    const out = [], x = id % cols;
    if (x + step < cols) out.push(id + step);
    if (id + cols * step < cols * rows) out.push(id + cols * step);
    if (x >= step) out.push(id - step);
    if (id >= cols * step) out.push(id - cols * step);
    return out;
  }

  function checkGrid({ cols, rows, start, goal, cells }) {
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1 ||
        !Array.isArray(cells) || cells.length !== cols * rows) {
      throw new TypeError('Expected a rectangular grid of cells');
    }
    for (const value of cells) {
      if (value !== 0 && value !== 1 && value !== 5) {
        throw new RangeError('Cell costs must be 0, 1 or 5');
      }
    }
    for (const id of [start, goal]) {
      if (!Number.isInteger(id) || id < 0 || id >= cells.length || cells[id] === 0) {
        throw new RangeError('Endpoints must be walkable cell indices');
      }
    }
  }

  // A* compares (g + h, h, insertion order). Setting h=0 yields Dijkstra.
  const compare = (a, b) => a.f - b.f || a.h - b.h || a.order - b.order;
  class MinHeap {
    constructor() { this.items = []; }
    push(entry) {
      const items = this.items;
      let i = items.length;
      while (i > 0) {
        const parent = Math.floor((i - 1) / 2);
        if (compare(items[parent], entry) <= 0) break;
        items[i] = items[parent];
        i = parent;
      }
      items[i] = entry;
    }
    pop() {
      const items = this.items, first = items[0], last = items.pop();
      if (items.length) {
        let i = 0;
        while (2 * i + 1 < items.length) {
          let child = 2 * i + 1;
          if (child + 1 < items.length && compare(items[child + 1], items[child]) < 0) child++;
          if (compare(last, items[child]) <= 0) break;
          items[i] = items[child];
          i = child;
        }
        items[i] = last;
      }
      return first;
    }
  }

  function solve(grid, kind) {
    if (!['bfs', 'dijkstra', 'astar'].includes(kind)) throw new RangeError('Unknown algorithm');
    checkGrid(grid);
    const { cells, start, goal, cols, rows } = grid;
    const distance = Array(cells.length).fill(Infinity);
    const parent = Array(cells.length).fill(-1);
    const visited = [];
    const bfs = kind === 'bfs';
    const queue = [], heap = new MinHeap();
    let order = 0, head = 0;
    function enqueue(id, g) {
      distance[id] = g;
      if (bfs) {
        queue.push({ id, g });
        return;
      }
      const h = kind === 'astar'
        ? Math.abs(id % cols - goal % cols) + Math.abs(Math.floor(id / cols) - Math.floor(goal / cols))
        : 0;
      heap.push({ id, g, h, f: g + h, order: order++ });
    }

    enqueue(start, 0);
    while (true) {
      const entry = bfs ? queue[head++] : heap.pop();
      if (!entry) return { visited, path: [], cost: null };
      const { id, g } = entry;
      if (g !== distance[id]) continue; // An improved route superseded this entry.
      visited.push(id);
      if (id === goal) {
        // BFS optimizes steps, but all three report the actual cost of entering cells.
        const path = [goal];
        let cost = 0;
        for (let p = goal; p !== start; p = parent[p]) {
          cost += cells[p];
          path.push(parent[p]);
        }
        return { visited, path: path.reverse(), cost };
      }
      for (const next of neighbors(id, cols, rows)) {
        if (!cells[next]) continue;
        const candidate = g + (bfs ? 1 : cells[next]);
        if (candidate >= distance[next]) continue;
        parent[next] = id;
        enqueue(next, candidate);
      }
    }
  }

  // Mulberry32, using only 32-bit operations for portable replay, including seed 0.
  function seededRandom(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let x = Math.imul(seed ^ (seed >>> 15), seed | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  function carveMaze(random) {
    const cells = Array(COLS * ROWS).fill(0), stack = [START];
    cells[START] = 1;
    while (stack.length) {
      const id = stack[stack.length - 1];
      const options = neighbors(id, COLS, ROWS, 2).filter(next => cells[next] === 0);
      if (!options.length) {
        stack.pop();
        continue;
      }
      const next = options[Math.floor(random() * options.length)];
      cells[(id + next) / 2] = cells[next] = 1;
      stack.push(next);
    }
    return cells;
  }

  function generate(preset = 'detour', seed = 42) {
    if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
      throw new RangeError('Seed must be an unsigned 32-bit integer');
    }
    const random = seededRandom(seed);
    const grid = { cols: COLS, rows: ROWS, cells: [], start: START, goal: GOAL };
    switch (preset) {
      case 'detour':
        grid.cells = Array.from(DETOUR, symbol => symbol === '#' ? 0 : symbol === '~' ? 5 : 1);
        break;
      case 'blank':
        grid.cells = Array(COLS * ROWS).fill(1);
        break;
      case 'maze':
        grid.cells = carveMaze(random);
        break;
      case 'random':
        for (let attempt = 0; attempt < 32; attempt++) {
          grid.cells = Array.from({ length: COLS * ROWS }, () => {
            const value = random();
            return value < 0.24 ? 0 : value < 0.43 ? 5 : 1;
          });
          grid.cells[START] = grid.cells[GOAL] = 1;
          if (solve(grid, 'bfs').cost !== null) return grid;
        }
        // Even the worst sequence of rejected samples terminates with a valid route.
        grid.cells.fill(1, START, GOAL + 1);
        break;
      default:
        throw new RangeError('Unknown map preset');
    }
    return grid;
  }

  return { generate, solve };
});
