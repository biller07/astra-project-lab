'use strict';
// node verify-inputs.cjs [collection-repository] [--write]
// Node 20+ and Python 3.9+ with a local IANA time-zone database. No checkout.
const { strict: assert } = require('node:assert');
const { createHash, webcrypto } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const commit = 'e875bebac1a5166962a4abd99a437550978b85ba';
const file = join(__dirname, 'inputs.json');
const sha = value => createHash('sha256').update(value).digest('hex');
// Pin every byte of the small, inspected code and synthetic data set before execution.
const pins = {
  'receipt-lens/core.js': '087478831f36d12b5f26c8f6f1ac5a9f84cfaf8fa0684a85320a614a049855ba',
  'receipt-lens/pair-sample.js': 'ded8cddf6a24cf7fff047c3e2bea5c2a24705f5888ef41c8a54cb26e970bca67',
  'receipt-lens/sample.js': '2a62a9df1217307d6a9d957f74b98bb398c99d047e5e600159cb9fda884f49d0',
  'deadline-lab/deadline_lab.py': 'f32f6e74ffe3e6ad18ae28c7f35fab0f44a765cfa1158b723a8bbe5aac484746',
  'deadline-lab/revisions/schedules.json': '928f8c4e8e94e2f6e382bc029c61788f1a4d2f65b492b8013f8de91cd4500e52',
  'deadline-lab/revisions/labels.json': 'd00a31a0cdecccec925b69c1dff5bd166c6b357ccba8388d4b3ed3965df4f0c9',
  'queue-clinic/engine.js': 'bc8e9215bd73ecce9d99d7ba115f9fd35f7d8d109f5258e443caca95ea6b1780',
  'queue-clinic/ack-log.cjs': '33cde450382ed50d6907c465b9f0b276c994b55507fc9c60ca28c64f65f47417',
  'interview-replay/ack-trace.js': '54df72aa74e82a30597b43a552c9ce50bf91468465c5d04904cd473e68edaa69',
  'interview-replay/ack.js': '4d0ff268414269b48294debef343188c797fa01bc25fb7c000963f8969ac6614'
};

let stage = '参数';
function readSources(repository) {
  const code = {}, sources = [];
  for (const [path, expected] of Object.entries(pins)) {
    stage = '读取并校验 ' + path;
    const result = spawnSync('git', ['--no-optional-locks', '-C', repository, 'show', commit + ':' + path],
      { timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] });
    assert.equal(result.status, 0);
    const sha256 = sha(result.stdout);
    assert.equal(sha256, expected);
    sources.push({ path, sha256 });
    code[path] = result.stdout.toString('utf8');
  }
  return { code, sources };
}

async function receiptLens(code) {
  const context = vm.createContext({ File, TextEncoder, crypto: webcrypto });
  for (const name of ['core.js', 'sample.js', 'pair-sample.js']) {
    vm.runInContext(code['receipt-lens/' + name], context);
  }
  const { parseManifest, compareReceipts } = context.ReceiptLens;
  async function compare(legacy) {
    const pair = await context.ReceiptPairSample(legacy);
    const { rows, counts } = compareReceipts(parseManifest(pair.before), parseManifest(pair.after));
    return { rows, summary: { uncertain: counts.uncertain, states: Array.from(rows, row => row.status) } };
  }
  const left = await compare(true), right = await compare(false);
  // These two comparisons differ only in whether recorded SHA-256 evidence is available.
  const withoutHashes = rows => JSON.stringify(rows.map(({ before, after }) => [before, after]),
    (key, value) => key === 'sha256' ? undefined : value);
  assert.equal(withoutHashes(left.rows), withoutHashes(right.rows));
  assert.ok(left.rows.every(row => !row.before?.sha256 && !row.after?.sha256));
  const index = right.rows.findIndex(row => row.name === '记录/潮位.csv');
  const row = right.rows[index];
  const samples = [];
  for (const after of [false, true]) {
    const sample = await context.ReceiptSample(after);
    const csv = sample.files.find(item => item.name === row.name);
    const bytes = Buffer.from(await csv.file.arrayBuffer());
    const record = after ? row.after : row.before;
    assert.equal(bytes.length, record.bytes);
    assert.equal(sha(bytes), record.sha256);
    samples.push(bytes);
  }
  const [a, b] = samples;
  assert.equal(a.length, b.length);
  assert.equal(row.before.modified, row.after.modified);
  const changedBytes = a.reduce((count, value, i) => count + Number(value !== b[i]), 0);
  const values = samples.map(bytes => {
    const line = bytes.toString('utf8').split('\n').find(item => item.startsWith('00:00,'));
    return Number(line.split(',')[1]);
  });
  assert.deepEqual(values, [159, 155]);
  assert.deepEqual([left.rows.length, left.summary.uncertain, right.summary.uncertain,
    left.rows[index].status, row.status, changedBytes], [6, 4, 2, 'uncertain', 'changed', 1]);
  return {
    total: right.rows.length, before: left.summary, after: right.summary,
    sameSize: { name: row.name.split('/').pop(), bytes: a.length, changedBytes, values,
      before: left.rows[index].status, after: row.status, sha256: samples.map(sha) }
  };
}

// Run the pinned parser with timelines alone. Only the scoring step loads labels.
// The synthetic source filename supplies __file__ without loading a Python module from disk.
const scorer = `
import json, sys
source, schedules, labels = json.load(sys.stdin)
lab = {"__name__": "retest", "__file__": "deadline_lab.py"}
exec(compile(source, "deadline_lab.py", "exec"), lab)
rows = json.loads(schedules)
ids = [r["id"] for r in rows]
assert len(ids) == len(set(ids))
answers = [[lab["infer"](r["timeline"], previous=previous)[0] for r in rows]
           for previous in (True, False)]
labels = json.loads(labels)
assert set(ids) == set(labels)
gold = [lab["instant"](labels[k]["gold"], require_offset=True)
        if labels[k]["gold"] is not None else None for k in ids]
def score(guesses):
    matches = [a == b for a, b in zip(guesses, gold)]
    unsupported = sum(a is not None and b is None for a, b in zip(guesses, gold))
    return dict(correct=sum(matches), unsupported=unsupported, matches=matches)
assert ids[0] == 'fix-no-zone'
timeline = rows[0]['timeline']
fields = dict(pair.strip().split('=', 1) for pair in timeline.split(';'))
def canonical(value):
    return lab['show'](value, lab['UTC'])
sample = dict(timeline=timeline, original=fields['投稿截止'], correction=fields['更正后的投稿截止'],
              before=canonical(answers[0][0]), after=canonical(answers[1][0]), gold=canonical(gold[0]))
print(json.dumps(dict(retest=True, total=len(rows), unknown=gold.count(None),
                      before=score(answers[0]), after=score(answers[1]), sample=sample)))
`;
function deadlineLab(code) {
  const result = spawnSync('python3', ['-B', '-I', '-S', '-c', scorer], {
    cwd: __dirname, timeout: 15000, encoding: 'utf8',
    input: JSON.stringify([code['deadline-lab/deadline_lab.py'],
      code['deadline-lab/revisions/schedules.json'], code['deadline-lab/revisions/labels.json']])
  });
  assert.equal(result.status, 0);
  const scores = JSON.parse(result.stdout);
  const { total, unknown, before, after } = scores;
  assert.deepEqual([total, unknown, before.correct, after.correct,
    before.unsupported, after.unsupported], [16, 6, 9, 16, 2, 0]);
  return scores;
}

function queueClinic(code) {
  const context = vm.createContext({});
  vm.runInContext(code['queue-clinic/engine.js'], context);
  const scenario = 'timeout';
  function run(fixed) {
    const { stats, events } = context.QueueEngine.run(scenario, fixed);
    const count = kind => events.filter(event => event.kind === kind).length;
    assert.equal(stats.attempts, count('start'));
    assert.equal(stats.applied, count('apply'));
    assert.equal(count('timeout'), 1);
    assert.equal(count('dedup'), Number(fixed));
    assert.equal(events.at(-1).kind, 'ack');
    return { attempts: stats.attempts, writes: stats.applied,
      events: Array.from(events, ({ time, id, kind, title }) => ({ time, id, kind, title })) };
  }
  const before = run(false), after = run(true);
  assert.deepEqual([before.attempts, after.attempts, before.writes, after.writes], [2, 2, 2, 1]);
  // The generator may import only the pinned, in-memory simulator, never the work tree.
  const generator = { module: {}, require(name) {
    assert.equal(name, './engine.js');
    return context.QueueEngine;
  }};
  vm.runInNewContext(code['queue-clinic/ack-log.cjs'], generator);
  const snapshot = code['interview-replay/ack-trace.js'];
  assert.equal(generator.module.exports(), snapshot);
  const drill = vm.createContext({});
  vm.runInContext(snapshot, drill);
  vm.runInContext(code['interview-replay/ack.js'], drill);
  const facts = structuredClone(vm.runInContext('AckDrill.analyze(AckTrace)', drill));
  const expected = [];
  for (const [key, lane] of Object.entries({ before, after })) {
    for (const kind of ['start', 'apply']) {
      const times = lane.events.filter(event => event.kind === kind).map(event => event.time);
      expected.push({ key, kind, times, repeat: times.length > 1 });
    }
  }
  assert.deepEqual(facts, expected);
  return { scenario, before, after };
}

async function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const paths = args.filter(arg => arg !== '--write');
  assert.ok(paths.length <= 1 && !paths[0]?.startsWith('-'));
  const { code, sources } = readSources(paths[0] || join(__dirname, '../..'));
  stage = '重算 Receipt Lens 合成回执';
  const receipt = await receiptLens(code);
  stage = '复测 Deadline Lab 更正组，请检查 Python 3.9+ 与本地时区库';
  const deadline = deadlineLab(code);
  stage = '重算 Queue Clinic 模拟时间线';
  const queue = queueClinic(code);
  const output = JSON.stringify({ commit, synthetic: true, receipt, deadline, queue, sources }, null, 2) + '\n';
  stage = write ? '写入 inputs.json' : '逐字节校验 inputs.json';
  if (write) writeFileSync(file, output);
  assert.equal(readFileSync(file, 'utf8'), output);
  console.log('已核对 ' + sources.length + ' 份固定来源与 3 组模拟对照。inputs.json SHA-256 ' + sha(output));
}
main().catch(() => {
  console.error('未通过核验。失败环节为' + stage + '。');
  process.exitCode = 1;
});
