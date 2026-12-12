# Receipt Lens · 归档文件体检

用一份清单检查测试目录，也可直接对比两份回执，逐项查看中断前后留下的证据。整个过程在浏览器本地进行，源文件只读。

**[试试 B 站分 P](index.html#parts)**　·　**[打开目录体检](index.html)**　·　**[打开回执对比](index.html#compare)**　·　[小屏预览](docs/compare-mobile.png)　·　[English](#english)　·　[版本记录](CHANGELOG.md)　·　[MIT](LICENSE)

## 本次只选 P2，另外两项去哪了？

打开 [分 P 对照](index.html#parts)，或从「回执对比」进入「B 站分 P」。本地使用时请保留完整项目目录，双击 `index.html` 即可，无需服务器。演示只用合成字节，不访问平台。

![全选后只选 P2，前次独有两项。用全选清单体检完整目录，缺失为零](docs/parts.png)

1. **比较选择范围**。前次全选 3 个分 P，后次只选 P2。P1、P3 显示「仅在前次」。ClipLoom 0.4.0 的 B 站回执只列出本次选中的已核实文件。双回执没有提供其他文件的现状。
2. **换目录验证**。点「目录含 3 P」，再点「目录仅含 P2」。页面用同一份全选清单实际检查两份合成目录，分别得到缺失 0 和 2。上方回执对比始终是 2 项仅在前次、1 项内容一致。两个导出按钮分别下载对比和体检报告。[小屏预览](docs/parts-mobile.png)
3. **切换证据**。点「全选 3 P」查看两次全选。切回「只选 P2」后再选「旧版无摘要」，P2 变为无法确认。点击「中途取消」模拟尚未生成新回执，页面清空旧结果并停止导出。点击「重试只选 P2」后恢复对比。
4. **用自己的测试清单体检**。导入两份 v1 回执后，若有仅在前次的已完成项，可点「用前次清单体检」。页面只带入前次回执的文件名和已解析条目，等待另选目录。选择与清单路径对应的媒体所在目录，检查范围为前次清单全部条目。目录中同名清单的核对字段不同会暂停。导入的 v1 数据没有说明选择意图，工具不会根据文件名、条目数或平台猜测少列原因。

| 输入 | 仅在后次 | 仅在前次 | 内容变化 | 无法确认 | 内容一致 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 全选 → 全选 | 0 | 0 | 0 | 0 | 3 |
| 全选 → 只选 P2 | 0 | 2 | 0 | 0 | 1 |
| 只选 P2 → 全选 | 2 | 0 | 0 | 0 | 1 |
| 全选 → 只选 P2，旧版无摘要 | 0 | 2 | 0 | 1 | 0 |

## 复现一次中断与重试

保留本项目目录，用新版桌面 Chrome 打开本地 `index.html`，点击「回执对比」。无需启动服务器。两张卡片分别表示写入中断时与重试结束时的合成记录。

![两份合成回执各有五条记录，六个路径中有一个仅在后次、一个仅在前次、一个变化、两个无法确认和一个一致](docs/compare.png)

1. **看实况**。前次有白塔照片及配套实况，后次只列出照片。实况片段单独标为「仅在前次」。两份回执都只有照片的大小和时间，照片内容无法确认。
2. **看重试**。风速表从未完成变为已写入 52 B。前次没有完整内容，无法判断两次内容是否相同。
3. **看等长改写**。潮位表的首个观测值从 159 变为 155，字节数仍为 956，时间也未变。完整摘要不同，可检出内容变化。点「旧版无摘要」，同一行变为无法确认。切换仅移除摘要，其他字段保持不变。
4. **互换方向**。点两张卡片之间的箭头，实况片段改为「仅在后次」，日落记录改为「仅在前次」。点统计卡筛选，可搜索相对路径。点击「导出脱敏对比报告」下载所有行的匿名分类，见[合成报告](examples/comparison.report.json)。

| 证据 | 仅在后次 | 仅在前次 | 内容变化 | 无法确认 | 内容一致 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 含摘要的示例 | 1 | 1 | 1 | 2 | 1 |
| 去掉全部摘要 | 1 | 1 | 0 | 4 | 0 |

**换用本机测试回执**。点击前次、后次卡片分别选择 JSON，或将文件逐个拖入对应卡片，顺序不限。首次选择会同时清空两份内置样本。单侧输入、读取失败或输入格式不合法时不会沿用旧结果。切回目录体检会清空本轮输入。

**如何判断**。按 NFC 规范化后的完整相对路径逐项配对。任一侧为 `pending` 时，优先标为无法确认。其余单侧记录按方向标为「仅在后次」或「仅在前次」，改名也会产生这样一对记录。两侧完成时，大小不同或两个 SHA-256 不同都能确认变化。若大小不同但摘要相同，证据相互矛盾，保留为无法确认。仅当大小和两个完整 SHA-256 均匹配才判内容一致。界面只截短显示合成摘要。

**边界**。回执对比只读取所选的两份清单，不检查磁盘。单侧记录不能证明实际文件已删除或新建。两边都漏记的路径不会出现。摘要由清单提供，未验证其来源。原始 v1 清单没有摘要时，大小和修改时间不能证明内容相同。示例使用原创文本、合成观测值及实况占位字节，仅检验对比逻辑。

![整理前的合成归档，两个文件缺失，一份潮位表等长改写，另有两个额外文件，其中一份重复](docs/before.png)

## 目录体检示例

1. 在「目录体检」中打开合成示例。可参考[整理后预览](docs/after.png)和[小屏预览](docs/mobile.png)。
2. 点击 **播放对比**。页面会重新检查「海岸观察」的两份合成样本，约 3.4 秒后切到整理后。也可手动切换。
3. 查看 `记录/潮位.csv`。整理前只改写了一个字节，大小仍是 956 B，SHA-256 检出了差异。点击「重复」可找到同一幅晨光图的额外副本。
4. 点击 **导出脱敏报告**。可对照 [整理前报告](examples/before.report.json) 和 [整理后报告](examples/after.report.json)。每次导出都覆盖本轮全部结果，不受搜索和筛选影响。

| 合成目录 | 清单 | 实有 | 通过 | 缺失 | 损坏 | 额外 | 重复副本 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 整理前 | 8 | 8 | 5 | 2 | 1 | 2 | 1 |
| 整理后 | 8 | 8 | 8 | 0 | 0 | 0 | 0 |

整理前的两份额外文件中，一份也是重复副本。两组数据共用同一份清单。动画只切换样本，工具不执行修复或去重。

## 核对测试目录

- **目录里已有清单**　点击「选择目录」。若根目录恰有一份 `manifest.json` 或 `作品归档清单.json`，会自动读取并从文件统计中排除。若有两份，请手动指定其中一份。其他文件照常核对。
- **清单单独存放**　先把一份 JSON 文件拖到页面或点击「导入清单」，再选择对应目录。也可以先选没有标准清单的目录，再导入。只有一侧数据时会提示配对，尚未选择的文件不会报缺失。根目录中出现同名、不同内容的清单时会停止。
- **查看差异**　点统计卡筛选，再点一次恢复全部。可按相对路径搜索，每页最多 40 项。没有可信的校验值时，请结合说明列判断「通过」的含义。
- **结束**　点「清空并返回示例」或关闭页面。每次新的独立体检都需要重新选择输入。若需另存报告，请保存在测试目录以外，避免下次把报告算作额外文件。

若想用文件选择器复现上表，可在本项目目录用 Node.js 22+ 运行以下可选命令。

```sh
node examples/create-demo.cjs
```

命令单独创建 `examples/demo/before/` 和 `examples/demo/after/`，内含相同的清单与不同的合成文件。请分两次选取这两个子目录。生成器遇到已有 `examples/demo/` 会退出，不覆盖。网页本身不需要生成器。

## 清单格式

使用 UTF-8 JSON，版本号为 1，`files` 可以是数组，也可以是 ClipLoom v1 的记录对象。下例中 `示例.txt` 的内容为三个 ASCII 字符 `abc`，末尾无换行。

```json
{
  "version": 1,
  "files": [
    {
      "name": "示例.txt",
      "bytes": 3,
      "sha256": "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    }
  ]
}
```

- `name` 使用以所选目录为根的相对路径，子目录用 `/` 分隔。匹配区分大小写，采用 Unicode NFC。绝对路径、空路径段、反斜线、点路径段、控制字符和归一化后的重复路径会被拒绝。
- `bytes` 为非负整数字节数。`sha256` 可选，提供时需为 64 位十六进制字符串。没有摘要时，若有 `modified`，按毫秒核对修改时间。`pending: true` 可省略大小，一律列为待核查。
- ClipLoom 清单只提取以上字段，不使用记录键、作者、作品说明和链接。使用标准 JSON 解析，同一个对象内重复的 JSON 属性名会保留最后一项，请避免同名属性。

| 结果 | 判断依据 |
| --- | --- |
| 通过 | 已满足清单提供的条件。明细区分 SHA-256 一致、大小和时间一致、仅核对大小 |
| 缺失 | 浏览器提供的所选目录中找不到已完成记录对应的路径，不能追溯文件去留原因 |
| 损坏 | 实际字节数不符，或字节数相同而 SHA-256 不符 |
| 额外 | 所选文件未被清单列出 |
| 重复 | 同大小且 SHA-256 相同的每组中，除参照文件外的副本。优先以清单内通过的文件作参照 |
| 待核查 | 写入未完成、读取失败，或在没有摘要时修改时间无法核实或不一致 |

## 脱敏报告与接口兼容

- **回执对比**　[分 P 报告](examples/parts.report.json) 和 [海岸观察报告](examples/comparison.report.json) 使用报告格式 v2。固定字段 `kind: "receipt-comparison"`、`directoryChecked: false` 指明证据来源。仅有的状态为 `beforeOnly`、`afterOnly`、`changed`、`uncertain`、`same`。单侧记录不会导出为文件缺失。内嵌的目录体检也不会改写对比报告。
- **目录体检**　沿用 v1 的 `counts` 和 `issues`。其中 `missing` 仅代表在本次所选文件中找不到对应路径。浏览器可能略过某些文件，体检也不能证明曾经发生删除。
- **旧版兼容**　输入继续接受 v1 数组和对象，不要求生产端增加选择范围字段。新代码使用 `compareCoverage`。为兼容已有集成，`compareReceipts` 保留旧的 `missing`、`added` 键，它们分别等价于仅在前次、仅在后次。两种调用经 `redactedComparison` 都会生成 v2 报告。读取既有 v1 对比报告的程序应按版本映射上述键，勿与目录体检分类混用。

## 边界

- 浏览器只提供用户选择的文件快照。无法发现空子目录或浏览器略过的文件。选错根目录会产生大量路径差异。目录按钮依赖浏览器的文件夹选择功能，内置示例需要 Web Crypto。
- 仅核对大小时只试读文件首字节，无法发现等长篡改或证明整段媒体可播放。内容校验依赖可信清单。重复表示字节相同，不能据此断定哪份应该删除。
- 单份清单限 32 MiB。需要比对摘要或检查同大小候选时才做完整哈希。大文件每次读取最多 4 MiB，处理大量文件时可点击「取消体检」。
- 明细会在本页显示所选测试文件的相对路径。导出只含版本、数量、问题类别和当次报告的匿名关联编号，不含源文件名、目录、哈希、时间和原始错误信息。报告仍会显示文件数量与副本关系。
- 页面没有上传接口、远程依赖或持久化存储。对话框中浏览器可能使用「上传」字样确认目录选择。本工具只读取所选文件，导出的 JSON 是一次独立下载。

## 离线测试

Node.js 22+ 的标准库即可运行 31 项合成测试。浏览器的 12 组测试另需本机可解析的 Playwright 与 Chrome。测试在临时目录内生成样本，使用独立的离线上下文，检查双回执方向、旧清单、输入隔离、拖放、目录输入、下载脱敏、动画、筛选、分 P 范围、归档取消、前次清单转入目录体检和六档视口，最后比对源文件名称、字节哈希和修改时间。

```sh
node --test tests/*.test.cjs
node tests/browser.cjs
```

## English

Choose **回执对比** (Compare receipts) to inspect two v1 JSON manifests without reading the archive. Try the interrupted transfer and retry example, then select **旧版无摘要** to remove the digests. Choose **B 站分 P** to compare all three parts against a single selection. The v2 comparison report marks paths as beforeOnly or afterOnly. It cannot establish file deletion. Check the two sample folders against the full receipt to see how identical receipts can coexist with zero or two missing paths. Pending records remain inconclusive. Equal sizes require two matching SHA-256 digests to establish a content match.

Receipt Lens is a read-only, offline archive checker. Open the local `index.html` in a recent desktop Chrome browser. Play the built-in comparison, or select a test folder with a v1 manifest. You can also drop a JSON manifest first and then select its folder. Review missing, changed, extra and duplicate files, filter by status and download a redacted JSON report. The comparison uses two synthetic datasets. The app never repairs or deletes files. A size match alone cannot establish content integrity.
