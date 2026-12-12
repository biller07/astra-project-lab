'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generate, solve } = require('../engine.js');
const { encode, decode } = require('../experiment.js');

const example = 'RR1.400000g2Y2s.RNarRNaERNKORL-uLILySL_MRglERiPcPhMwRNZnpTPqRUmGRMtLrfUFPOEAZVG80_Ieiy2pU4abR8OrIdfoRNarRNar.1WVuB9';
const sample = () => ({ grid: generate(), preset: 'detour', seed: 42, weighted: true });
const chineseError = error => error instanceof Error && /[\u4e00-\u9fff]/.test(error.message);

test('fixed RR1 example round-trips through both browser and CommonJS APIs', () => {
  assert.equal(encode(sample()), example);
  assert.deepEqual(decode(example), sample());
  const browser = {};
  browser.window = browser;
  const source = require('node:fs').readFileSync(require.resolve('../experiment.js'), 'utf8');
  require('node:vm').runInNewContext(source, browser);
  assert.equal(browser.window.RouteExperiment.encode(sample()), example);
  assert.deepEqual(structuredClone(browser.window.RouteExperiment.decode(example)), sample());
});

test('preserves each preset, uint32 boundaries, and both weight modes', () => {
  for (const preset of ['detour', 'blank', 'maze', 'random']) {
    for (const seed of [0, 1, 42, 0x7fffffff, 0x80000000, 0xffffffff]) {
      const grid = generate(preset, seed);
      Object.freeze(grid.cells);
      Object.freeze(grid);
      for (const weighted of [true, false]) {
        const input = Object.freeze({ grid, preset, seed, weighted });
        const code = encode(input);
        assert.equal(code.length, 115);
        assert.match(code, /^RR1\.[a-zA-Z0-9_.-]+$/);
        const result = decode(code);
        assert.deepEqual(result, input);
        assert.equal(encode(result), code);
      }
    }
  }
});

test('edits and inaccessible goals survive, including high costs in unweighted mode', () => {
  const input = sample();
  input.weighted = false;
  Object.assign(input.grid, { start: 0, goal: 344 });
  input.grid.cells.fill(5);
  input.grid.cells.fill(0, 15, 30);
  input.grid.cells[0] = input.grid.cells[344] = 1;
  input.grid.cells[1] = input.grid.cells[23] = 0;
  const restored = decode(encode(input));
  assert.deepEqual(restored, input);
  assert.equal(solve(restored.grid, 'astar').cost, null);
  restored.grid.cells[2] = 0;
  assert.equal(input.grid.cells[2], 5);
});

test('rejects corrupted, incomplete, multiline, or unsupported codes anywhere', () => {
  for (let i = 0; i < example.length; i++) {
    const code = example.slice(0, i) + (example[i] === 'A' ? 'B' : 'A') + example.slice(i + 1);
    assert.throws(() => decode(code), chineseError);
  }
  for (const value of [
    null, 42, {}, [], '', example.slice(1), example + '\n', ' ' + example,
    example.replace('RR1.', 'RR2.'), example.replace('RNar', '中文内容'), 'x'.repeat(100000)
  ]) assert.throws(() => decode(value), chineseError);
});

test('rejects invalid fields even with a valid checksum', () => {
  // Independent CRC-32 fixtures for a blank board with endpoints at 0 and 344.
  for (const [header, firstBlock, crc, reason] of [
    ['8000000005O', 'RNar', '3ZXnn2', /选项/],
    ['3400000005O', 'RNar', '2mtGqn', /种子/],
    ['30000005P5O', 'RNar', '0JJ2vt', /普通格/],
    ['3000000005P', 'RNar', '0MHYJj', /普通格/],
    ['30000000000', 'RNar', '1X9G4j', /重合/],
    ['3000000005O', '____', '0Cxk45', /地形/],
    ['3000000005O', '0000', '1E8RAW', /普通格/]
  ]) {
    const code = 'RR1.' + header + '.' + firstBlock + 'RNar'.repeat(22) + '.' + crc;
    assert.throws(() => decode(code), reason);
  }
});

test('encoding validates the full board and metadata before packing', () => {
  for (const patch of [
    { grid: null }, { preset: 'custom' }, { weighted: 0 }, { weighted: 'true' },
    { seed: -1 }, { seed: 2 ** 32 }, { seed: 0.25 }, { seed: '42' }, { seed: NaN }
  ]) assert.throws(() => encode({ ...sample(), ...patch }), chineseError);
  const grid = generate();
  for (const patch of [
    { cols: 15, rows: 23 }, { start: -1 }, { goal: 345 }, { start: grid.goal },
    { start: 1.1 }, { goal: '1' }, { cells: [1] }, { cells: Array(345) },
    { cells: Array(345).fill(0) }, { cells: Array(345).fill(5) },
    { cells: [...grid.cells.slice(0, -1), 2] }, { cells: [...grid.cells.slice(0, -1), '1'] }
  ]) assert.throws(() => encode({ ...sample(), grid: { ...grid, ...patch } }), chineseError);
});
