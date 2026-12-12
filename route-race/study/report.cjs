// Route Race · MIT · See LICENSE
'use strict';
const fs = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const load = name => fs.readFileSync(join(__dirname, '..', name));
const frozen = '4a3689e65825c49ec6910904cb69198270f64775636c56942a6c65559d2ff26d';

function verify() {
  const manifest = load('study/FROZEN.sha256');
  if (digest(manifest) !== frozen) throw new Error('冻结清单已改变。');
  for (const line of manifest.toString('ascii').trimEnd().split('\n')) {
    const [expected, file] = line.split('  ');
    if (digest(load(file)) !== expected) throw new Error(file + ' 与冻结摘要不一致。');
  }
  // Reproduce the unfiltered first draws without importing the search engine.
  if (require('./sample.cjs').source() !== load('study/cohort.js').toString('utf8')) {
    throw new Error('无法按预定种子复原冻结地图。');
  }
}

function report() {
  verify();
  const { measure, summarize } = require('./analysis.js');
  const rows = measure();
  const raw = rows.filter(row => row.group === 'raw');
  const groups = {
    raw,
    reachable: raw.filter(row => row.reachable),
    unreachable: raw.filter(row => !row.reachable),
    barrier: rows.filter(row => row.group === 'barrier')
  };
  const summaries = {};
  for (const [key, subset] of Object.entries(groups)) {
    summaries[key] = { uniform: summarize(subset, 'uniform'), weighted: summarize(subset, 'weighted') };
  }
  return { schema: 'route-race/seed-study-v1', rows, summaries };
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length && args[0] !== '--write')) {
      throw new Error('用法为 node study/report.cjs [--write]');
    }
    const data = report();
    const bytes = Buffer.from(JSON.stringify(data, null, 2) + '\n');
    if (args.length) fs.writeFileSync(join(__dirname, 'results.json'), bytes);
    if (!load('study/results.json').equals(bytes)) throw new Error('报告与本次复算结果不一致。');
    const { raw, barrier } = data.summaries;
    console.log('已核对冻结输入和全部搜索。主组 ' + raw.uniform.total + ' 张，可达 ' +
      raw.uniform.reachable + ' 张。另有隔断组 ' + barrier.uniform.total + ' 张。');
    console.log('results.json SHA-256 ' + digest(bytes));
  } catch (error) {
    console.error(error.code ? '读写失败，错误码为 ' + error.code : error.message);
    process.exitCode = 1;
  }
}
module.exports = { verify, report };
