"use strict";

const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
require("../sample.js");

async function createDemo() {
  const root = join(__dirname, "demo");
  // 一次性创建。已有目录、文件或同名符号链接都会让创建失败。
  mkdirSync(root);
  for (const stage of ["before", "after"]) {
    const { text, files } = await globalThis.ReceiptSample(stage === "after");
    const dir = join(root, stage);
    mkdirSync(dir);
    writeFileSync(join(dir, "manifest.json"), text, { flag: "wx" });
    const folders = new Set();
    for (const { name, file } of files) {
      const parts = name.split("/");
      if (parts.length !== 2 || parts.some(p => !p || p === "." || p === ".." || /[\\:]/.test(p))) {
        throw new Error("Invalid sample name");
      }
      if (!folders.has(parts[0])) {
        mkdirSync(join(dir, parts[0]));
        folders.add(parts[0]);
      }
      writeFileSync(join(dir, ...parts), new Uint8Array(await file.arrayBuffer()), { flag: "wx" });
    }
  }
  console.log("已生成 examples/demo/before 和 examples/demo/after。请分别使用各自的 manifest.json 和样例目录。");
}

createDemo().catch(error => {
  console.error(error.code === "EEXIST"
    ? "样例目录或文件已存在，已停止。不会覆盖现有内容。"
    : "样例生成失败。请检查 Node.js 版本和写入权限，已生成的文件会保留。");
  process.exitCode = 1;
});
