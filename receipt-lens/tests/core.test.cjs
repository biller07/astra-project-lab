"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { parseManifest, audit, redacted } = require("../core.js");

// Entirely synthetic. No directory access, network, or fixture downloads.
const parse = files => parseManifest(JSON.stringify({ version: 1, files }));
const sha = data => createHash("sha256").update(data).digest("hex");
const actual = (name, data, modified) => ({
  name, file: Object.assign(new Blob([data]), { lastModified: modified })
});
const listed = (name, data) => ({ name, bytes: Buffer.byteLength(data), sha256: sha(data) });
const names = rows => rows.map(row => row.name);

test("v1 list and ClipLoom map strip unknown fields and normalize names", () => {
  const sha256 = sha("abc");
  const entries = parseManifest("\uFEFF" + JSON.stringify({
    version: 1, files: {
      "synthetic-key": { name: "e\u0301.txt", bytes: 3, modified: 0, extra: "omit" },
      "other-key": { name: "未来", pending: true, synthetic: true }
    }
  }));
  assert.deepEqual(entries, [{ name: "é.txt", bytes: 3, modified: 0 }, { name: "未来", pending: true }]);
  assert.deepEqual(parse([{ name: "abc", bytes: 3, sha256: sha256.toUpperCase(), other: 1 }]),
    [{ name: "abc", bytes: 3, sha256 }]);
});

test("malformed JSON and invalid fields fail without echoing input", () => {
  for (const text of ["{SYNTHETIC_BAD_JSON", "null", "[]", '{"version":2,"files":[]}', '{"version":1}']) {
    assert.throws(() => parseManifest(text), error => !error.message.includes("SYNTHETIC"));
  }
  for (const override of [
    { bytes: -1 }, { bytes: 0.1 }, { bytes: 2 ** 53 }, { bytes: "3" }, { bytes: undefined },
    { modified: null }, { modified: -1 }, { sha256: "a".repeat(63) }, { sha256: "g".repeat(64) },
    { pending: "true" }, { name: null }
  ]) {
    assert.throws(() => parse([{ name: "SYNTHETIC", bytes: 3, ...override }]),
      error => !error.message.includes("SYNTHETIC"));
  }
  assert.throws(() => parse([null]));
});

test("ambiguous paths and NFC collisions are rejected on both sides", async () => {
  for (const name of ["", ".", "..", "/demo", "C:/demo", "a\\b", "ab//c", "ab/", "a/./b",
    "a/../b", "a\0b", "a\nb", "\u202eb", "\ud800"]) {
    assert.throws(() => parse([{ name, bytes: 0 }]), /相对路径/);
    await assert.rejects(audit([], [actual(name, "")]), /相对路径/);
  }
  for (const name of ["é", "e\u0301"]) {
    assert.throws(() => parse([{ name: "é", bytes: 1 }, { name, bytes: 2 }]), /重复路径/);
    await assert.rejects(audit([], [actual("é", "1"), actual(name, "22")]), /重复路径/);
  }
});

test("NFC, case, subdirectories and non-HTML names retain their identities", async () => {
  const paths = ["箱/é", "箱/É", "é", "__proto__", "constructor", "<demo> & 📚"];
  const result = await audit(paths.map((name, i) => listed(name, String(i))),
    paths.map((name, i) => actual(name.normalize("NFD"), String(i))));
  assert.deepEqual(names(result.ok), paths);
  assert.deepEqual(result.duplicate, []);
});

test("before and after: missing, different length, equal-length mutation, extra, copy", async () => {
  const expected = [listed("one", "aa"), listed("two", "bb"), listed("three", "cc"), listed("four", "dd")];
  const files = [actual("copy", "aa"), actual("one", "aa"), actual("two", "b"), actual("four", "dx")];
  const progress = [];
  const before = await audit(expected, files, { onProgress: p => progress.push(p) });
  assert.deepEqual(progress, [0, 1, 2, 3, 4].map(done => ({ done, total: 4 })));
  assert.deepEqual(redacted(before).counts, {
    expected: 4, actual: 4, ok: 1, missing: 1, damaged: 2, extra: 1, duplicate: 1, unverified: 0
  });
  assert.deepEqual(names(before.ok), ["one"]);
  assert.deepEqual(before.missing, [{ name: "three", bytes: null, expectedBytes: 2, reason: "所选目录中未找到该路径" }]);
  assert.deepEqual(before.damaged, [
    { name: "two", bytes: 1, expectedBytes: 2, reason: "大小不符" },
    { name: "four", bytes: 2, expectedBytes: 2, reason: "内容校验不符" }
  ]);
  assert.deepEqual(names(before.extra), ["copy"]);
  assert.deepEqual(names(before.duplicate), ["copy"]);
  assert.equal(before.duplicate[0].original, "one");
  const after = await audit(expected, [
    actual("one", "aa"), actual("two", "bb"), actual("three", "cc"), actual("four", "dd")
  ]);
  assert.equal(after.ok.length, 4);
  assert.deepEqual(redacted(after).issues, []);
  assert.equal(await files[2].file.text(), "b");
});

test("empty directory, empty list, and identical zero-length blobs", async () => {
  const progress = [];
  const empty = await audit(parse([]), [], { onProgress: p => progress.push(p) });
  assert.deepEqual(progress, [{ done: 0, total: 0 }]);
  assert.deepEqual(redacted(empty).issues, []);
  assert.deepEqual(names((await audit([listed("empty", "")], [])).missing), ["empty"]);
  const result = await audit([listed("empty", "")], [actual("a", ""), actual("empty", ""), actual("b", "")]);
  assert.equal(result.ok[0].bytes, 0);
  assert.deepEqual(names(result.duplicate), ["a", "b"]);
  assert.ok(result.duplicate.every(row => row.original === "empty"));
});

test("size-only, changed or unknown timestamp, pending, and hash precedence", async () => {
  const entries = parse({
    s: { name: "size", bytes: 1 },
    t: { name: "time", bytes: 1, modified: 11 },
    u: { name: "different", bytes: 1, modified: 11 },
    v: { name: "unknown", bytes: 1, modified: 0 },
    w: { name: "pending", pending: true },
    x: { name: "absent", pending: true },
    y: { ...listed("hashed", "e"), modified: 11 }
  });
  const result = await audit(entries, [
    actual("size", "a"), actual("time", "b", 11), actual("different", "c", 12),
    actual("unknown", "d"), actual("pending", "f"), actual("hashed", "e", 12)
  ]);
  assert.deepEqual(names(result.ok), ["size", "time", "hashed"]);
  assert.equal(result.ok[0].reason, "仅核对大小");
  assert.deepEqual(names(result.unverified), ["different", "unknown", "pending", "absent"]);
  assert.deepEqual(result.missing, []);
  assert.deepEqual(result.damaged, []);
});

test("a matching listed file owns a duplicate group, independent of input order", async () => {
  const entries = [listed("bad", "?"), listed("good", "!")];
  const files = ["extra", "bad", "good"].map(name => actual(name, "!"));
  for (const order of [files, files.slice().reverse()]) {
    const result = await audit(entries, order);
    assert.deepEqual(names(result.duplicate), ["bad", "extra"]);
    assert.ok(result.duplicate.every(row => row.original === "good"));
  }
});

test("revoked access, metadata failure, and short reads never pass or leak error text", async () => {
  const fail = () => { throw new Error("SYNTHETIC_ERROR"); };
  const entries = [listed("revoked", "a"), listed("short", "b"),
    { name: "metadata", bytes: 1 }, { name: "probe", bytes: 2 }];
  const result = await audit(entries, [
    { name: "revoked", file: { size: 1, arrayBuffer: fail } },
    { name: "short", file: { size: 1, arrayBuffer: async () => new ArrayBuffer(0) } },
    { name: "metadata", file: { get size() { fail(); } } },
    { name: "probe", file: { size: 2, slice: fail } },
    { name: "outside", file: { size: 3, slice: fail } }
  ]);
  assert.equal(result.unverified.length, 5);
  assert.equal(result.ok.length + result.missing.length + result.damaged.length, 0);
  assert.deepEqual(names(result.extra), ["outside"]);
  assert.doesNotMatch(JSON.stringify(result), /SYNTHETIC_ERROR/);
});

test("cancellation before, during and after a read never returns a partial audit", async () => {
  const cancelled = e => e.name === "AbortError" && !e.message.includes("SYNTHETIC");
  const initial = new AbortController();
  initial.abort("SYNTHETIC");
  await assert.rejects(audit([], [], { signal: initial.signal }), cancelled);
  const middle = new AbortController();
  const file = { size: 1, async arrayBuffer() { middle.abort(); return new ArrayBuffer(1); } };
  await assert.rejects(audit([listed("x", "a")], [{ name: "x", file }], { signal: middle.signal }), cancelled);
  const end = new AbortController();
  await assert.rejects(audit([], [actual("x", "")], {
    signal: end.signal, onProgress({ done }) { if (done === 1) end.abort(); }
  }), cancelled);
});

test("offline fallback matches Node SHA-256 across padding boundaries", async t => {
  if (globalThis.crypto) t.mock.getter(globalThis, "crypto", () => undefined);
  for (const length of [0, 1, 55, 56, 63, 64, 65, 119, 120, 127, 128, 129, 4096]) {
    const data = Buffer.alloc(length, 0xab);
    const result = await audit([listed("block", data)], [actual("block", data)]);
    assert.equal(result.ok.length, 1, 'length ' + length);
  }
});

test("large file is read in bounded slices and includes the final partial block", async () => {
  const limit = 4 * 1024 * 1024;
  const data = Buffer.alloc(2 * limit + 56, 0x35);
  data[limit] = 0x74;
  data[data.length - 1] = 0x05;
  const spans = [];
  const file = {
    size: data.length,
    slice(start, end) {
      spans.push([start, end]);
      return new Blob([data.subarray(start, end)]);
    }
  };
  const result = await audit([listed("big", data)], [{ name: "big", file }]);
  assert.equal(result.ok.length, 1);
  assert.deepEqual(spans, [[0, limit], [limit, 2 * limit], [2 * limit, data.length]]);
});

test("report exports counts and linked anonymous IDs only", async () => {
  const result = await audit([
    { ...listed("SYNTHETIC/original", "a"), modified: 12345678 },
    listed("SYNTHETIC/absent", "x")
  ], [actual("SYNTHETIC/copy", "a"), actual("SYNTHETIC/original", "a")]);
  const report = redacted(result);
  assert.deepEqual(report, {
    version: 1,
    counts: { expected: 2, actual: 2, ok: 1, missing: 1, damaged: 0, extra: 1, duplicate: 1, unverified: 0 },
    issues: [
      { id: "F0001", category: "missing" },
      { id: "F0002", category: "extra" },
      { id: "F0002", category: "duplicate", originalId: "F0003" }
    ]
  });
  assert.doesNotMatch(JSON.stringify(report), /SYNTHETIC|12345678|[a-f0-9]{64}/);
  assert.throws(() => redacted({ ...result, actual: "SYNTHETIC" }));
});
