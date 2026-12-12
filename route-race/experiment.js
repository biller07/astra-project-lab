// Route Race · MIT · See LICENSE
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RouteExperiment = factory();
})(globalThis, function () {
  'use strict';

  const presets = ['detour', 'random', 'maze', 'blank'];
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  const terrain = [0, 1, 5];
  const cols = 23, rows = 15, size = cols * rows;
  const group = 15; // 3^15 fits in four radix-64 digits, with no padding.
  const format = /^RR1\.[A-Za-z0-9_-]{11}\.[A-Za-z0-9_-]{92}\.[A-Za-z0-9_-]{6}$/;

  function validate(input) {
    if (!input || !presets.includes(input.preset) || typeof input.weighted !== 'boolean') {
      throw new Error('地图类型或权重开关无效。');
    }
    if (!Number.isInteger(input.seed) || input.seed < 0 || input.seed > 0xffffffff) {
      throw new Error('种子必须是 0 到 4294967295 之间的整数。');
    }
    const grid = input.grid;
    if (!grid || grid.cols !== cols || grid.rows !== rows ||
        !Array.isArray(grid.cells) || grid.cells.length !== size) {
      throw new Error('地图必须为 23 列、15 行。');
    }
    const { cells, start, goal } = grid;
    for (const cell of cells) {
      if (!terrain.includes(cell)) throw new Error('地图含有未知地形。');
    }
    for (const id of [start, goal]) {
      if (!Number.isInteger(id) || id < 0 || id >= size || cells[id] !== 1) {
        throw new Error('起点和终点必须位于地图内的普通格。');
      }
    }
    if (start === goal) throw new Error('起点和终点不能重合。');
  }

  function digits(number, width) {
    let result = '';
    for (let i = 0; i < width; i++) {
      result = alphabet[number % 64] + result;
      number = Math.floor(number / 64);
    }
    return result;
  }

  function readDigits(text) {
    let value = 0;
    for (const ch of text) value = value * 64 + alphabet.indexOf(ch);
    return value;
  }

  // CRC-32 over the ASCII prefix, header and terrain. Detects copying errors only.
  function checksum(body) {
    let crc = 0xffffffff;
    for (let i = 0; i < body.length; i++) {
      crc ^= body.charCodeAt(i);
      for (let bit = 0; bit < 8; bit++) {
        crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
      }
    }
    return digits((crc ^ 0xffffffff) >>> 0, 6);
  }

  function encode(input) {
    validate(input);
    const { grid, preset, seed, weighted } = input;
    const flags = presets.indexOf(preset) + (weighted ? 4 : 0);
    const header = digits(flags, 1) + digits(seed, 6) + digits(grid.start, 2) + digits(grid.goal, 2);
    let body = 'RR1.' + header + '.';
    for (let i = 0; i < size; i += group) {
      let word = 0;
      for (let j = i; j < i + group; j++) {
        word = word * 3 + terrain.indexOf(grid.cells[j]);
      }
      body += digits(word, 4);
    }
    return body + '.' + checksum(body);
  }

  function decode(text) {
    if (typeof text !== 'string' || text.length !== 115 || !format.test(text)) {
      throw new Error('实验码格式有误，请粘贴完整的 RR1 实验码。');
    }
    const [, header, map, check] = text.split('.');
    if (check !== checksum(text.slice(0, -7))) {
      throw new Error('实验码校验失败，请检查是否复制完整。');
    }
    const flags = readDigits(header[0]);
    if (flags > 7) throw new Error('实验码含有未知选项。');
    const seed = readDigits(header.slice(1, 7));
    const start = readDigits(header.slice(7, 9));
    const goal = readDigits(header.slice(9));
    const cells = [];
    for (let i = 0; i < map.length; i += 4) {
      let word = readDigits(map.slice(i, i + 4));
      if (word >= 3 ** group) throw new Error('实验码中的地形编码无效。');
      const offset = cells.length;
      for (let j = group - 1; j >= 0; j--) {
        cells[offset + j] = terrain[word % 3];
        word = Math.floor(word / 3);
      }
    }
    const input = {
      grid: { cols, rows, cells, start, goal },
      preset: presets[flags % 4],
      seed,
      weighted: flags >= 4
    };
    validate(input);
    return input;
  }

  return { encode, decode };
});
