'use strict';
// node verify-inputs.cjs [--write] [repo]   ·   Node 20+ and local Git objects
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const commit = 'adbb3bbf459c88bf8d7fa0d3af6f1ba3679b4b74';
const selectionSha256 = '7f970d7f329efe28afd79662fa6c27d79d16b724d8552a81150f05232575ebf4';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const local = name => join(__dirname, name);
let stage = '命令行参数';

function readRelease(repo) {
  const text = {}, sources = [];
  function load(name, expected) {
    const path = 'route-race/' + name;
    stage = '读取或核对 ' + path;
    const result = spawnSync('git', ['--no-optional-locks', '-C', repo, 'show', commit + ':' + path],
      { env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' },
        timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] });
    assert.equal(result.status, 0);
    const sha256 = sha(result.stdout);
    assert.equal(sha256, expected);
    sources.push({ path, sha256 });
    text[name] = result.stdout.toString('utf8');
  }
  load('study/results.json', '8296b3c0d62fa59128baef6511f5d3e97d2e2feea0184eb413ead33804c1e62d');
  load('study/analysis.js', 'ba047122fa559c372e4616f97d6213d2df3b36f89cfcb17d4331a80cb02459eb');
  load('study/FROZEN.sha256', '4a3689e65825c49ec6910904cb69198270f64775636c56942a6c65559d2ff26d');
  for (const line of text['study/FROZEN.sha256'].trimEnd().split('\n')) {
    const [digest, name] = line.split('  ');
    load(name, digest);
  }
  return { text, sources };
}

function reproduce(text) {
  stage = '从固定种子复原首次抽图';
  const context = vm.createContext({});
  vm.runInContext(text['experiment.js'], context);
  // Only the pure sampler runs. Its CLI and disk operations are disabled.
  const sampler = { module: {}, require(name) {
    if (name === '../experiment.js') return context.RouteExperiment;
    assert.ok(['node:fs', 'node:path'].includes(name));
    return {};
  }};
  vm.runInNewContext(text['study/sample.cjs'], sampler);
  assert.equal(sampler.module.exports.source(), text['study/cohort.js']);

  stage = '复跑并独立核对 648 条搜索轨迹';
  for (const name of ['engine.js', 'replay.js', 'study/cohort.js']) {
    vm.runInContext(text[name], context);
  }
  // Capture the exact weighted paths checked by the published independent audit.
  const recordings = new Map();
  const generate = context.RouteReplay.generate;
  context.RouteReplay.generate = input => {
    const record = generate(input);
    assert.ok(!recordings.has(record.codes.weighted));
    recordings.set(record.codes.weighted, { grid: input.grid, runs: record.runs.weighted });
    return record;
  };
  vm.runInContext(text['study/analysis.js'], context);
  const { measure, summarize } = context.RouteStudy;
  const rows = measure();
  assert.equal(recordings.size, 108);
  stage = '复验分组、每图指标和发布报告';
  const raw = rows.filter(row => row.group === 'raw');
  const groups = {
    raw,
    reachable: raw.filter(row => row.reachable),
    unreachable: raw.filter(row => !row.reachable),
    barrier: rows.filter(row => row.group === 'barrier')
  };
  assert.equal(raw.length, 96);
  assert.equal(groups.barrier.length, 12);
  assert.ok(groups.barrier.every(row => !row.reachable));
  const summaries = {};
  for (const [key, sample] of Object.entries(groups)) {
    summaries[key] = { uniform: summarize(sample, 'uniform'), weighted: summarize(sample, 'weighted') };
  }
  const report = { schema: 'route-race/seed-study-v1', rows, summaries };
  assert.equal(JSON.stringify(report, null, 2) + '\n', text['study/results.json']);
  return { rows, raw, recordings };
}

function select(raw, plan) {
  stage = '按冻结规则选取主组教学样本';
  assert.equal(plan.revision, commit.slice(0, 7));
  assert.equal(plan.source, 'route-race/study/results.json');
  assert.equal(plan.mode, 'weighted');
  assert.equal(plan.population, 'raw');
  const matches = { split: [], tie: [], blocked: [] };
  assert.deepEqual(plan.cases.map(scene => scene.key), Object.keys(matches));
  // The original cohort is already in ascending ID order, verified by measure().
  for (const { id, reachable, weighted } of raw) {
    const { bfs: b, dijkstra: d, astar: a } = weighted;
    if (!reachable) {
      matches.blocked.push(id);
      continue;
    }
    if (b.steps < d.steps && d.steps < a.steps && b.cost > d.cost && d.cost === a.cost &&
        a.expanded < Math.min(b.expanded, d.expanded)) matches.split.push(id);
    if (b.cost === d.cost && d.cost === a.cost && b.steps === d.steps && d.steps === a.steps &&
        new Set([b.expanded, d.expanded, a.expanded]).size === 3) matches.tie.push(id);
  }
  for (const ids of Object.values(matches)) {
    assert.ok(ids.length);
    assert.deepEqual(ids, [...ids].sort());
  }
  return matches;
}

function mapData(row, recordings) {
  const { id, group, seed, code, weighted } = row;
  stage = '核对 ' + id + ' 的动画与沙地计费';
  const { grid, runs: traces } = recordings.get(code);
  const runs = {};
  for (const kind of ['bfs', 'dijkstra', 'astar']) {
    const { path, visited, cost } = traces[kind];
    const { expanded, steps } = weighted[kind];
    const sand = cost === null ? null : path.slice(1).filter(cell => grid.cells[cell] === 5).length;
    assert.equal(visited.length, weighted[kind].visited);
    assert.equal(new Set(visited).size, visited.length);
    assert.equal(expanded, visited.length - Number(row.reachable));
    assert.equal(steps, row.reachable ? path.length - 1 : null);
    assert.equal(cost, row.reachable ? steps + sand * 4 : null);
    runs[kind] = { path, visited, cost, expanded, steps, sand };
  }
  return { id, group, seed, code, grid, runs };
}

function main(args) {
  const write = args[0] === '--write';
  if (write) args.shift();
  assert.ok(args.length <= 1 && !args[0]?.startsWith('-'));
  stage = '核对冻结的 selection.json';
  const bytes = readFileSync(local('selection.json'));
  assert.equal(sha(bytes), selectionSha256);
  const plan = JSON.parse(bytes);
  const { text, sources } = readRelease(args[0] || local('../..'));
  const { rows, raw, recordings } = reproduce(text);
  const matches = select(raw, plan);
  const maps = rows.map(row => mapData(row, recordings));
  const evidence = { commit, release: plan.release, sources, selectionSha256, matches, maps };
  const output = Buffer.from(JSON.stringify(evidence) + '\n');
  stage = '逐字节核对 evidence.json';
  const target = local('evidence.json');
  if (write) writeFileSync(target, output);
  assert.ok(readFileSync(target).equals(output));
  console.log('108 张地图、648 次搜索与发布报告一致。');
  for (const [scene, ids] of Object.entries(matches)) console.log(scene, ids.join(' '));
  console.log('evidence.json SHA-256 ' + sha(output));
}

try {
  main(process.argv.slice(2));
} catch {
  console.error('未通过核验。失败环节为' + stage + '。');
  process.exitCode = 1;
}
