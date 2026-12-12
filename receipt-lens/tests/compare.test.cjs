"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { parseManifest, compareReceipts, redactedComparison } = require("../core.js");

function receipt(files) {
  const entries = parseManifest(JSON.stringify({ version: 1, files }));
  return Object.freeze(entries.map(Object.freeze));
}

function file(name, text) {
  return { name, bytes: Buffer.byteLength(text), sha256: createHash("sha256").update(text).digest("hex") };
}

function check(before, after, expected) {
  const result = compareReceipts(before, after);
  assert.equal(result.before, before.length);
  assert.equal(result.after, after.length);
  const counts = { added: 0, missing: 0, changed: 0, uncertain: 0, same: 0 };
  for (const status of Object.values(expected)) counts[status]++;
  assert.deepEqual(result.counts, counts);
  assert.deepEqual(result.rows.map(row => row.name).sort(), Object.keys(expected).sort());
  for (const row of result.rows) {
    assert.equal(row.status, expected[row.name], row.name);
    assert.match(row.reason, /\p{Script=Han}/u);
    assert.deepEqual(row.before, before.find(entry => entry.name === row.name) ?? null);
    assert.deepEqual(row.after, after.find(entry => entry.name === row.name) ?? null);
  }
  return result;
}

test("旧版对象与数组双向对比，照片保留、实况缺失、同大小内容替换", () => {
  const photo = file("pair/photo.jpg", "still");
  const before = receipt({
    syntheticA: photo,
    syntheticB: file("pair/live.mov", "motion"),
    syntheticC: { ...file("clip", "ABC"), modified: 5 },
    syntheticD: { name: "retry", pending: true }
  });
  const after = receipt([
    file("retry", "ok"), { ...file("clip", "XYZ"), modified: 5 },
    { name: "new", bytes: 0 }, photo
  ]);
  const common = { "pair/photo.jpg": "same", clip: "changed", retry: "uncertain" };
  check(before, after, { ...common, "pair/live.mov": "missing", new: "added" });
  check(after, before, { ...common, "pair/live.mov": "added", new: "missing" });
});

test("中断记录优先于路径缺失、大小差异和相同摘要", () => {
  const pending = { ...file("partial", "x"), pending: true };
  const before = receipt([pending, { name: "aborted", pending: true }]);
  const after = receipt([file("partial", "xy"), { name: "started", pending: true }]);
  const expected = { partial: "uncertain", aborted: "uncertain", started: "uncertain" };
  check(before, after, expected);
  check(after, before, expected);
  check(before, before, { partial: "uncertain", aborted: "uncertain" });
  check(receipt([pending]), receipt([file("partial", "x")]), { partial: "uncertain" });
});

test("缺少任一摘要时，同名同大小无法确认，修改时间不能证明内容", () => {
  const plain = { name: "legacy", bytes: 0, modified: 10 };
  const hashed = { ...file("legacy", ""), modified: 10 };
  const old = receipt([plain]);
  const expected = { legacy: "uncertain" };
  check(old, old, expected);
  check(old, receipt([{ ...plain, modified: 11 }]), expected);
  check(old, receipt([hashed]), expected);
  check(receipt([hashed]), old, expected);
  check(receipt([hashed]), receipt([{ ...hashed, modified: 11, sha256: hashed.sha256.toUpperCase() }]),
    { legacy: "same" });
});

test("大小不同可判定变化，大小与相同摘要相矛盾时保留疑问", () => {
  const a = file("a", "0");
  const before = receipt([a, { name: "b", bytes: 1 }, file("c", "0")]);
  const after = receipt([{ ...a, bytes: 2 }, { name: "b", bytes: 2 }, file("c", "01")]);
  check(before, after, { a: "uncertain", b: "changed", c: "changed" });
});

test("路径按 NFC 对齐，拒绝重复路径，同内容改名按缺失和新增记录", () => {
  const nfc = file("café", "x");
  const nfd = file("cafe\u0301", "x");
  const empty = receipt({});
  check(receipt([nfc]), receipt([nfd]), { "café": "same" });
  assert.throws(() => receipt([nfd, nfc]), /重复|同名/);
  assert.throws(() => compareReceipts([nfc, nfd], empty));
  assert.throws(() => compareReceipts(empty, [nfd, nfc]));
  check(receipt([file("a/x", "x")]), receipt([file("b/x", "x")]), { "a/x": "missing", "b/x": "added" });
  check(empty, receipt([]), {});
});

test("脱敏导出只保留版本、类型、计数和逐项匿名编号及状态", () => {
  const before = receipt({
    syntheticKey: { ...file("sample/name", "test"), modified: 123456789, error: "synthetic error" },
    otherKey: { name: "retry", pending: true }
  });
  const result = check(before, receipt([file("sample/name", "test"), file("extra", "x")]),
    { "sample/name": "same", retry: "uncertain", extra: "added" });
  const expected = {
    version: 2, kind: "receipt-comparison", directoryChecked: false, before: 2, after: 2,
    counts: { afterOnly: 1, beforeOnly: 0, changed: 0, uncertain: 1, same: 1 },
    items: [
      { id: "F0001", status: "same" }, { id: "F0002", status: "uncertain" },
      { id: "F0003", status: "afterOnly" }
    ]
  };
  assert.deepEqual(redactedComparison(result), expected);
  const extraFields = { ...result, counts: { ...result.counts, error: "synthetic error" } };
  assert.deepEqual(redactedComparison(extraFields), expected);
  assert.throws(() => redactedComparison({ ...result, rows: [{ status: "sample/name" }] }));
});
