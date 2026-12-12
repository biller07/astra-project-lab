/* Receipt Lens | MIT | Classic script for local pages and Node.js. */
(function () {
  "use strict";

  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const isCount = value => Number.isSafeInteger(value) && value >= 0;

  // Paths are identifiers only. Never open, join, or resolve a manifest path.
  function relativeName(value) {
    if (typeof value !== "string" ||
        /^[a-z]:/i.test(value) ||
        /[\\\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(value) ||
        value.split("/").some(part => !part || part === "." || part === "..")) {
      throw new Error("文件名无效，请使用以正斜杠分隔的相对路径。");
    }
    return value.normalize("NFC");
  }

  function uniqueRows(rows, makeRow) {
    if (!Array.isArray(rows)) throw new Error("文件列表格式不正确。");
    const seen = new Set();
    return rows.map(row => {
      if (!isRecord(row)) throw new Error("文件记录格式不正确。");
      const name = relativeName(row.name);
      if (seen.has(name)) throw new Error("存在重复路径或规范化后同名的文件，请检查后重试。");
      seen.add(name);
      return makeRow(name, row);
    });
  }

  function entry(name, { bytes, sha256, modified, pending }) {
    if (pending !== undefined && typeof pending !== "boolean") {
      throw new Error("清单中的待完成标记无效。");
    }
    if (!(pending && bytes === undefined) && !isCount(bytes)) {
      throw new Error("清单中的文件大小必须是非负安全整数。");
    }
    if (modified !== undefined && !isCount(modified)) {
      throw new Error("清单中的修改时间必须是非负整数毫秒。");
    }
    if (sha256 !== undefined && (typeof sha256 !== "string" || !/^[a-f\d]{64}$/i.test(sha256))) {
      throw new Error("清单中的 SHA-256 必须是 64 位十六进制字符串。");
    }
    const out = { name };
    if (bytes !== undefined) out.bytes = bytes;
    if (sha256 !== undefined) out.sha256 = sha256.toLowerCase();
    if (modified !== undefined) out.modified = modified;
    if (pending) out.pending = true;
    return out;
  }

  function parseManifest(text) {
    let data;
    try {
      data = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch {
      throw new Error("无法解析清单，请选择有效的 JSON 文件。");
    }
    if (!isRecord(data) || data.version !== 1) throw new Error("仅支持第 1 版清单。");
    // ClipLoom's object keys may carry identifiers. Only use whitelisted value fields.
    return uniqueRows(isRecord(data.files) ? Object.values(data.files) : data.files, entry);
  }

  function checkAbort(signal) {
    if (signal && signal.aborted) {
      const error = new Error("已取消检查。");
      error.name = "AbortError";
      throw error;
    }
  }

  // Web Crypto takes a single buffer. For larger files use the SHA-256 compression
  // function from FIPS 180-4 on full blocks, keeping at most one slice in memory.
  const CHUNK = 4 * 1024 * 1024; // Must be divisible by 64.
  const K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);
  const rotate = (x, n) => (x >>> n) | (x << (32 - n));

  function blocks(view, state, w) {
    for (let pos = 0; pos + 64 <= view.byteLength; pos += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(pos + i * 4);
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        const s0 = rotate(x, 7) ^ rotate(x, 18) ^ (x >>> 3);
        const s1 = rotate(y, 17) ^ rotate(y, 19) ^ (y >>> 10);
        w[i] = w[i - 16] + s0 + w[i - 7] + s1;
      }
      let a = state[0], b = state[1], c = state[2], d = state[3];
      let e = state[4], f = state[5], g = state[6], h = state[7];
      for (let i = 0; i < 64; i++) {
        const s1 = rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25);
        const t1 = h + s1 + ((e & f) ^ (~e & g)) + K[i] + w[i];
        const s0 = rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22);
        const t2 = s0 + ((a & b) ^ (b & c) ^ (a & c));
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      state[0] += a; state[1] += b; state[2] += c; state[3] += d;
      state[4] += e; state[5] += f; state[6] += g; state[7] += h;
    }
  }

  async function read(blob, length, signal) {
    const buf = await blob.arrayBuffer();
    checkAbort(signal);
    if (buf.byteLength !== length) throw new Error("文件读取不完整。");
    return buf;
  }

  async function digest(file, size, signal) {
    if (size <= CHUNK && globalThis.crypto?.subtle) {
      const buf = await read(file, size, signal);
      const hash = await globalThis.crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
    }
    const state = new Uint32Array([
      0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19
    ]);
    const w = new Uint32Array(64);
    const remainder = size % 64;
    const tail = new Uint8Array(remainder < 56 ? 64 : 128);
    // Read even an empty file to distinguish an empty blob from revoked access.
    for (let start = 0; start < size || start === 0; start += CHUNK) {
      const end = Math.min(start + CHUNK, size);
      const blob = size <= CHUNK ? file : file.slice(start, end);
      const buf = await read(blob, end - start, signal);
      blocks(new DataView(buf), state, w);
      if (end === size) tail.set(new Uint8Array(buf, buf.byteLength - remainder));
    }
    tail[remainder] = 0x80;
    const final = new DataView(tail.buffer);
    final.setUint32(tail.length - 8, Math.floor(size / 0x20000000));
    final.setUint32(tail.length - 4, size * 8);
    blocks(final, state, w);
    return Array.from(state, word => word.toString(16).padStart(8, "0")).join("");
  }

  // Each byte-count/digest bucket is a set on each side, never a list of
  // pairings. An unreadable extra may hide another candidate of the same size.
  function locate(result, byName, actual, needed) {
    const buckets = new Map(), unreadable = new Set();
    const hints = { groups: [], unmatched: [], noDigest: [], incomplete: [] };
    for (const category of ["missing", "damaged"]) {
      for (const { name } of result[category]) {
        const want = byName.get(name);
        if (want.pending || !want.sha256) { hints.noDigest.push(name); continue; }
        const key = want.bytes + ":" + want.sha256;
        if (!buckets.has(key)) buckets.set(key, { bytes: want.bytes, sources: [], extras: [] });
        buckets.get(key).sources.push(name);
      }
    }
    if (!buckets.size) return hints;
    for (const row of actual) {
      if (byName.has(row.name) || (row.bytes !== null && !needed.has(row.bytes))) continue;
      if (!row.readable || !row.hash) { unreadable.add(row.bytes); continue; }
      buckets.get(row.bytes + ":" + row.hash)?.extras.push(row.name);
    }
    for (const { bytes, sources, extras } of buckets.values()) {
      const incomplete = unreadable.has(null) || unreadable.has(bytes);
      if (extras.length) hints.groups.push({ sources: sources.sort(), extras: extras.sort(), incomplete });
      else for (const name of sources) (incomplete ? hints.incomplete : hints.unmatched).push(name);
    }
    return hints;
  }

  async function audit(entries, files, { onProgress, signal } = {}) {
    checkAbort(signal);
    const expected = uniqueRows(entries, entry);
    const byName = new Map(expected.map(row => [row.name, row]));
    const frequencies = new Map();
    const actual = uniqueRows(files, (name, { file }) => {
      let bytes = null;
      try {
        const size = file.size;
        if (isCount(size)) {
          bytes = size;
          frequencies.set(bytes, (frequencies.get(bytes) || 0) + 1);
        }
      } catch { /* Unavailable metadata is handled like an unreadable file. */ }
      return { name, file, bytes };
    });
    const result = {
      expected: expected.length, actual: actual.length, ok: [], missing: [],
      damaged: [], extra: [], duplicate: [], unverified: []
    };
    const seen = new Set(actual.map(row => row.name));
    const needed = new Set(expected.filter(e => !e.pending && e.sha256 && !seen.has(e.name)).map(e => e.bytes));
    const groups = new Map();
    let done = 0;
    function progress() {
      if (onProgress) onProgress({ done, total: actual.length });
      checkAbort(signal);
    }
    progress();
    // Check listed paths first so only a verified anomaly can request more I/O.
    // Keep the original directory order when emitting the v1 rows and anonymous IDs.
    for (const listed of [true, false]) {
      for (const row of actual) {
        const { name, file, bytes } = row;
        const want = byName.get(name);
        if (!!want !== listed) continue;
        const full = frequencies.get(bytes) > 1 || (want?.sha256 && want.bytes === bytes && !want.pending);
        const probe = () => read(bytes ? file.slice(0, 1) : file, Math.min(bytes, 1), signal);
        row.readable = bytes !== null;
        if (row.readable) {
          try {
            if (full) row.hash = await digest(file, bytes, signal);
            else if (!want && needed.has(bytes)) {
              try { row.hash = await digest(file, bytes, signal); }
              catch {
                // Preserve the original one-byte access verdict on a failed optional
                // hash. An incomplete read can never establish a location hint.
                checkAbort(signal);
                await probe();
              }
            } else await probe();
            if (want?.modified !== undefined && !want.sha256) row.modified = file.lastModified;
          } catch {
            row.readable = false;
          }
          checkAbort(signal);
        }
        if (row.readable && want?.sha256 && !want.pending &&
            (bytes !== want.bytes || row.hash !== want.sha256)) needed.add(want.bytes);
        done++;
        progress();
      }
    }
    for (const { name, bytes, readable, hash, modified } of actual) {
      const want = byName.get(name);
      const candidate = frequencies.get(bytes) > 1;
      const item = { name, bytes };
      if (!want) result.extra.push({ ...item, reason: "清单外文件" });
      let rank = want ? 1 : 2;
      if (!readable) {
        result.unverified.push({ ...item, reason: "文件读取失败" });
      } else if (want?.pending) {
        result.unverified.push({ ...item, reason: "清单记录待完成" });
      } else if (want && (bytes !== want.bytes || (want.sha256 && want.sha256 !== hash))) {
        const reason = bytes !== want.bytes ? "大小不符" : "内容校验不符";
        result.damaged.push({ ...item, expectedBytes: want.bytes, reason });
      } else if (want && !want.sha256 && want.modified !== undefined && want.modified !== modified) {
        const reason = isCount(modified) ? "修改时间不符" : "无法核对修改时间";
        result.unverified.push({ ...item, reason });
      } else if (want) {
        rank = 0;
        const reason = want.sha256 ? "SHA-256 一致" :
          want.modified === undefined ? "仅核对大小" : "大小和修改时间一致";
        result.ok.push({ ...item, reason });
      }
      if (candidate && hash) {
        if (!groups.has(hash)) groups.set(hash, []);
        groups.get(hash).push({ name, bytes, rank });
      }
    }
    for (const { name, bytes, pending } of expected) {
      if (seen.has(name)) continue;
      if (pending) result.unverified.push({ name, bytes: null, reason: "清单记录待完成" });
      else result.missing.push({ name, bytes: null, expectedBytes: bytes, reason: "所选目录中未找到该路径" });
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      // Prefer a matching entry, then any listed file, then a stable path order.
      group.sort((a, b) => a.rank - b.rank || (a.name < b.name ? -1 : 1));
      const original = group[0].name;
      for (let i = 1; i < group.length; i++) {
        const { name, bytes } = group[i];
        result.duplicate.push({ name, bytes, original, reason: '与 ' + original + ' 相同' });
      }
    }
    result.locations = locate(result, byName, actual, needed);
    checkAbort(signal);
    return result;
  }

  function auditReport(result, includeLocations) {
    // Construct a new allowlisted report. No field from a source row is copied.
    const counts = { expected: result.expected, actual: result.actual, ok: result.ok.length };
    if (![counts.expected, counts.actual, counts.ok].every(isCount)) {
      throw new Error("检查统计无效。");
    }
    const ids = new Map();
    function idFor(name) {
      if (!ids.has(name)) ids.set(name, "F" + String(ids.size + 1).padStart(4, "0"));
      return ids.get(name);
    }
    const issues = [];
    for (const category of ["missing", "damaged", "extra", "duplicate", "unverified"]) {
      const rows = result[category];
      if (!Array.isArray(rows)) throw new Error("检查分类无效。");
      counts[category] = rows.length;
      for (const row of rows) {
        const issue = { id: idFor(row.name), category };
        if (category === "duplicate") issue.originalId = idFor(row.original);
        issues.push(issue);
      }
    }
    const report = { version: 1, counts, issues };
    if (!includeLocations) return report;
    // Keep the v1 report byte-compatible. This separate report only links IDs
    // from the same audit; never serialize paths, sizes, digests or raw errors.
    const hints = result.locations;
    const groups = hints.groups.map(group => ({
      sources: group.sources.map(idFor), extras: group.extras.map(idFor), incomplete: group.incomplete === true
    }));
    return { ...report, kind: "location-review", groups, unmatched: hints.unmatched.map(idFor),
      noDigest: hints.noDigest.map(idFor), incomplete: hints.incomplete.map(idFor) };
  }
  const redacted = result => auditReport(result, false);
  const redactedLocations = result => auditReport(result, true);

  // Compare recorded evidence only. A pending path does not establish file presence.
  function classify(a, b) {
    if (a?.pending || b?.pending) {
      if (a?.pending && b && !b.pending) return ["uncertain", "后次已写入，前次记录未完成"];
      if (a?.pending && b?.pending) return ["uncertain", "两次写入均未完成"];
      return ["uncertain", a?.pending ? "前次写入未完成" : "后次写入未完成"];
    }
    if (!a) return ["afterOnly", "前次清单未列出，无法判断何时写入"];
    if (!b) return ["beforeOnly", "后次清单未列出，回执无法确认去留"];
    if (a.bytes !== b.bytes) {
      return a.sha256 && a.sha256 === b.sha256
        ? ["uncertain", "大小不同但摘要相同，记录矛盾"]
        : ["changed", "两次记录相差 " + Math.abs(a.bytes - b.bytes) + " 字节"];
    }
    if (!a.sha256 || !b.sha256) {
      if (!a.sha256 && !b.sha256) return ["uncertain", "两次均无摘要，仅凭大小无法判断"];
      return ["uncertain", !a.sha256 ? "前次缺少 SHA-256" : "后次缺少 SHA-256"];
    }
    return a.sha256 === b.sha256
      ? ["same", "大小与 SHA-256 均一致"]
      : ["changed", "大小相同，SHA-256 不同"];
  }

  function countChanges(rows) {
    const counts = { afterOnly: 0, beforeOnly: 0, changed: 0, uncertain: 0, same: 0 };
    for (const { status } of rows) {
      if (typeof status !== "string" || !Object.hasOwn(counts, status)) throw new Error("回执对比分类无效。");
      counts[status]++;
    }
    return counts;
  }

  function compareCoverage(before, after) {
    const index = list => new Map(uniqueRows(list, entry).map(row => [row.name, row]));
    const left = index(before), right = index(after);
    const names = new Set([...left.keys(), ...right.keys()]);
    const rows = Array.from(names, name => {
      const a = left.get(name) ?? null, b = right.get(name) ?? null;
      const [status, reason] = classify(a, b);
      return { name, before: a, after: b, status, reason };
    });
    return { before: left.size, after: right.size, counts: countChanges(rows), rows };
  }

  // Compatibility for ClipLoom 0.4.0 callers. These aliases refer to receipt
  // membership only. The UI and exported reports use the unambiguous keys.
  function compareReceipts(before, after) {
    const result = compareCoverage(before, after);
    const { afterOnly: added, beforeOnly: missing, ...shared } = result.counts;
    result.counts = { added, missing, ...shared };
    for (const row of result.rows) {
      if (row.status === "beforeOnly") row.status = "missing";
      if (row.status === "afterOnly") row.status = "added";
    }
    return result;
  }

  function redactedComparison({ before, after, rows }) {
    if (!isCount(before) || !isCount(after) || !Array.isArray(rows)) throw new Error("回执统计无效。");
    const items = rows.map(({ status }, i) => ({
      id: "F" + String(i + 1).padStart(4, "0"),
      status: status === "missing" ? "beforeOnly" : status === "added" ? "afterOnly" : status
    }));
    const counts = countChanges(items);
    return { version: 2, kind: "receipt-comparison", directoryChecked: false, before, after, counts, items };
  }

  const api = Object.freeze({ parseManifest, audit, redacted, redactedLocations, compareCoverage, compareReceipts, redactedComparison });
  globalThis.ReceiptLens = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
