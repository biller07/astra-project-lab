/* Receipt Lens | MIT | Synthetic ClipLoom 0.7.0 receipts, no live data. */
(function () {
  "use strict";
  const lens = globalThis.ReceiptLens;
  // Exact version + files projections from the three-page fixture. Keep these
  // independent of the files we generate for audit, especially the pending row.
  const before = JSON.stringify({ version: 1, files: {
    "01_photo_1": { name: "色卡_01_图001.jpg", bytes: 96, modified: 5,
      sha256: "6920fa774f69907cd1454ad962a24a9dba34696e5ac8f0a85b4cf61688dcd906" },
    "02_photo_1": { pending: true, name: "色卡_02_图001.jpg" }
  } }, null, 2);
  const after = JSON.stringify({ version: 1, files: {
    "01_photo_1": { name: "色卡_01_图001.jpg", bytes: 96, modified: 5,
      sha256: "6920fa774f69907cd1454ad962a24a9dba34696e5ac8f0a85b4cf61688dcd906" },
    "02_photo_1": { name: "色卡_02_图001.jpg", bytes: 524305, modified: 10,
      sha256: "61f052d4045e487a40c94c13e5bdad1e908e0c56d48cc3e9678aa4393f898c13" },
    "03_photo_1": { name: "色卡_03_图001.jpg", bytes: 96, modified: 19,
      sha256: "7725bb292af435685bf61f6765bc936e79514e92bca9cc1db538626f51fcba36" }
  } }, null, 2);
  const target = "色卡_02_图001.jpg";

  function compare() {
    return lens.compareCoverage(lens.parseManifest(before), lens.parseManifest(after));
  }

  // The same synthetic JPEG header and repeated bytes as the upstream test.
  // None of these bytes come from a picture or a file on the user's computer.
  function directory(mode) {
    if (!["original", "changed", "missing"].includes(mode)) throw Error("未知目录样本");
    const files = [];
    for (const [i, time] of [[1,5], [2,10], [3,19]]) {
      if (i === 2 && mode === "missing") continue;
      const bytes = new Uint8Array(i === 2 ? 524305 : 96).fill(i);
      bytes.set([255,216,255]);
      if (i === 2 && mode === "changed") bytes[bytes.length - 1] ^= 1;
      const name = "色卡_0" + i + "_图001.jpg";
      files.push({ name, file: new File([bytes], name, { lastModified: time }) });
    }
    return files;
  }

  async function inspect(mode, signal) {
    const entries = lens.parseManifest(after);
    const files = directory(mode);
    const result = await lens.audit(entries, files, { signal });
    // A short illustration of the input. Only the full audit decides the result.
    const item = files.find(row => row.name === target);
    const tail = item ? Array.from(new Uint8Array(await item.file.slice(-5).arrayBuffer())) : null;
    return { result, tail };
  }

  const api = Object.freeze({ before, after, target, compare, directory, inspect });
  globalThis.RecoverySample = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
