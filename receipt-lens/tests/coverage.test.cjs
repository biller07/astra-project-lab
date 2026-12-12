"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const {
  parseManifest, compareCoverage, compareReceipts, redactedComparison, audit, redacted
} = require("../core.js");

// Synthetic parts and optional sidecars. The receipts need no selection metadata.
const sample = [
  ["合成演示-P01.mp4", "part-1"],
  ["合成演示-P02.mp4", "part-2"],
  ["合成演示-P03.mp4", "part-3"],
  ["合成演示-P02.srt", "text-2"],
  ["合成演示.jpg", "cover"]
];
const record = ([name, text]) => ({
  name, bytes: Buffer.byteLength(text), modified: 123456789,
  sha256: createHash("sha256").update(text).digest("hex")
});
const v1 = files => parseManifest(JSON.stringify({ version: 1, files }));
const mapFiles = rows => Object.fromEntries(rows.map((row, i) => ["synthetic-key-" + i, row]));
const statusByName = result => Object.fromEntries(result.rows.map(row => [row.name, row.status]));

test("B 站全选与单 P 双向对比，只判定两份 v1 清单各自覆盖的路径", () => {
  const parts = sample.map(record);
  for (const [all, single] of [
    [v1(parts), v1(mapFiles([parts[1]]))],
    [v1(mapFiles(parts)), v1([parts[1]])]
  ]) {
    for (const [before, after, only] of [
      [all, single, "beforeOnly"], [single, all, "afterOnly"]
    ]) {
      const result = compareCoverage(before, after);
      assert.equal(result.before, before.length);
      assert.equal(result.after, after.length);
      assert.deepEqual(result.counts, {
        afterOnly: 0, beforeOnly: 0, changed: 0, uncertain: 0, same: 1, [only]: 4
      });
      assert.deepEqual(statusByName(result), Object.fromEntries(
        parts.map(({ name }, i) => [name, i === 1 ? "same" : only])
      ));
      for (const row of result.rows) {
        assert.deepEqual(row.before, before.find(item => item.name === row.name) ?? null);
        assert.deepEqual(row.after, after.find(item => item.name === row.name) ?? null);
        assert.match(row.reason, /\p{Script=Han}/u);
        assert.doesNotMatch(row.reason, /已删除|已丢失|已下载|文件不存在/);
      }
    }
  }
});

test("旧清单与中断重试，缺少选项或摘要不会补出文件存在和内容相同的证据", () => {
  const [p1, p2, p3, sub, cover] = sample.map(record);
  const legacy = { name: p1.name, bytes: p1.bytes, modified: p1.modified };
  const before = v1(mapFiles([legacy, p2, p3, { name: sub.name, pending: true }]));
  const after = v1([
    p1, { ...p2, bytes: p2.bytes + 1 }, record([p3.name, "part-X"]),
    { ...cover, pending: true }
  ]);
  const expected = {
    [p1.name]: "uncertain", [p2.name]: "uncertain", [p3.name]: "changed",
    [sub.name]: "uncertain", [cover.name]: "uncertain"
  };
  for (const result of [compareCoverage(before, after), compareCoverage(after, before)]) {
    assert.deepEqual(statusByName(result), expected);
    assert.deepEqual(result.counts, { afterOnly: 0, beforeOnly: 0, changed: 1, uncertain: 4, same: 0 });
  }
  const retry = compareCoverage(before, v1([sub]));
  assert.equal(statusByName(retry)[sub.name], "uncertain");
  assert.equal(statusByName(retry)[p1.name], "beforeOnly");
  assert.equal(compareCoverage(v1([legacy]), v1([legacy])).counts.uncertain, 1);
});

test("同一组清单对应两种目录现场，只有体检能在所选目录内报缺失", async () => {
  const all = v1(sample.map(record));
  const single = v1([all[1]]);
  const files = sample.map(([name, text]) => ({ name, file: new Blob([text]) }));
  const full = await audit(all, files);
  const reduced = await audit(all, [files[1]]);
  assert.equal(full.ok.length, 5);
  assert.equal(full.missing.length, 0);
  assert.equal(reduced.ok.length, 1);
  assert.deepEqual(reduced.missing.map(row => row.name), all.filter((_, i) => i !== 1).map(row => row.name));
  assert.equal(redacted(reduced).version, 1);
  assert.equal(redacted(reduced).counts.missing, 4);
  const report = redactedComparison(compareCoverage(all, single));
  assert.equal(report.directoryChecked, false);
  assert.equal(report.counts.beforeOnly, 4);
  assert.ok(!Object.hasOwn(report.counts, "missing"));
});

test("新旧比较接口均导出同一份 v2 脱敏报告，剔除附加字段并从逐项状态重算", () => {
  const [p1, p2, p3, sub, cover] = sample.map(record);
  const before = v1(mapFiles([p1, p2, p3, { name: sub.name, pending: true }]));
  const after = v1([p2, record([p3.name, "part-X"]), sub, cover]);
  const modern = compareCoverage(before, after);
  const compatible = compareReceipts(before, after);
  assert.deepEqual(compatible.counts, { added: 1, missing: 1, changed: 1, uncertain: 1, same: 1 });
  assert.equal(statusByName(compatible)[p1.name], "missing");
  assert.equal(statusByName(compatible)[cover.name], "added");
  const expected = {
    version: 2, kind: "receipt-comparison", directoryChecked: false, before: 4, after: 4,
    counts: { afterOnly: 1, beforeOnly: 1, changed: 1, uncertain: 1, same: 1 },
    items: [
      { id: "F0001", status: "beforeOnly" }, { id: "F0002", status: "same" },
      { id: "F0003", status: "changed" }, { id: "F0004", status: "uncertain" },
      { id: "F0005", status: "afterOnly" }
    ]
  };
  for (const result of [modern, compatible]) {
    const extra = {
      ...result, directoryChecked: true, source: "synthetic-key-0",
      counts: { ...result.counts, changed: 900, note: cover.name },
      rows: result.rows.map(row => ({ ...row, id: p2.name, reason: p1.sha256, note: p3.modified }))
    };
    assert.deepEqual(redactedComparison(result), expected);
    assert.deepEqual(redactedComparison(extra), expected);
    assert.throws(() => redactedComparison({ ...extra, rows: [{ status: "constructor" }] }));
  }
});
