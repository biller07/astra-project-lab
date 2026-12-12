# Receipt Lens · 归档文件体检

用一份清单检查测试目录，也可直接对比两份回执，逐项查看中断前后留下的证据。整个过程在浏览器本地进行，源文件只读。

**[试试三页归档中断](recovery.html)**　·　**[试试 B 站分 P](index.html#parts)**　·　**[打开目录体检](index.html)**　·　**[打开回执对比](index.html#compare)**　·　[小屏预览](docs/compare-mobile.png)　·　[English](#english)　·　[版本记录](CHANGELOG.md)　·　[MIT](LICENSE)

## 原路径缺失，文件可能换了位置吗？

双击 `index.html`，点「练习 · 文件换位置了？」或打开[位置线索练习](index.html#locations)。先在「一对一」和「同名反例」之间切换。两次体检都缺失 2 项、损坏 1 项、额外 3 项。只有前者在额外文件中找到了清单里那份潮汐记录的内容。

| 合成目录 | 实际看到的线索 |
| --- | --- |
| 一对一 · `single` | 原路径缺失。新目录中的涨落时刻与清单记录的 20 字节及 SHA-256 一致，可能另有副本 |
| 一对多 · `spread` | 同一份内容存在于两条额外路径，工具列出两条，保留重复计数 |
| 多对一 · `shared` | 一条缺失路径与一条内容不符的路径都对应同一份 19 字节的额外文件，无法唯一配对 |
| 同名反例 · `decoys` | 新目录下的潮汐文件同名同长，改动 1 字节，未命中。风向无摘要、雨量待完成，两项都不能用作证据 |

也可以用 Node.js 22+ 在本目录执行 `node examples/create-locations.cjs`。生成器只新建一次 `examples/locations/`。点「导入清单」选其中的 `manifest.json`，再点「选择目录」仅选 `shared/`。查看文件明细里的组号，再分别导出脱敏报告和脱敏线索。想试反例，重新导入同一份清单，再单独选 `decoys/`。不需要改动样本。

目录体检仅为**缺失或损坏**且具有完整 SHA-256 的已完成清单项寻找位置线索。只比较实际清单外文件与清单期望的字节数和完整摘要。无摘要、待完成、原路径读取失败的记录不能建立关联。额外文件读不全时会提示核对范围受限。未找到只表示本次所选范围内没有可确认的清单外副本。相同内容无法证明发生过移动、改名或删除，所有原判断仍保留。请使用来源可信的清单，工具不验证签名。

## 重试后，第二张色卡一样吗？

双击 [recovery.html](recovery.html)，无需服务器、登录或选择本机目录。请保留项目中的脚本和样式文件。练习使用 ClipLoom 0.7.0 三页中断测试里的合成字节和两份 v1 回执的核对字段。

1. **只看回执**。第 2 张色卡已保存，清单提交失败。前次这条记录只有文件名和 `pending: true`。用户点击「核对这一项并继续」后，ClipLoom 重新接收该项，两遍读取本地文件并核对大小与 SHA-256，匹配后才补记。先选一个判断，看看前次究竟留下了哪些证据。
2. **再查目录**。回答后会自动检查原样目录。点「改 1 字节」，再点「缺第 2 张」。三次始终采用后次清单，分别得到 3 项通过、1 项损坏、1 项缺失。等长反例只把第 524305 个字节从十六进制 `02` 改为 `03`，名称、大小、修改时间保持不变。界面显示末 5 字节供观察，体检按完整摘要判断。
3. **交给另一个人复查**。展开「查看两份原始核对字段」，分别保存前次与后次 JSON。打开[原回执对比](index.html#compare)，依次导入这两份文件。预期为第 1 项内容一致、第 2 项无法确认、第 3 项仅在后次。重试后首次得到的摘要无法追溯第 2 项的历史内容，当前目录中缺失也不能说明文件为何不在。

本练习仅用内存中的合成文件，未接入平台。文件头和填充字节只用于校验测试。页面不补写回执，不修复文件。点击「重新练习」可清除本轮判断与体检结果。

### 把中断题做成单个 HTML 文件

只需 Python 3，在本目录中执行下面两行。第一行创建新文件，已有同名文件时会停止。第二行只比较内容。生成的 HTML 内含样例、摘要计算、样式、图标和 MIT 许可，直接双击即可作答，仍可下载两份合成回执。如需导入对比，请保留完整项目。

```sh
python3 -B build-recovery.py Receipt-Lens-Recovery-local.html
python3 -B build-recovery.py --check Receipt-Lens-Recovery-local.html
```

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
- **位置线索**　`audit` 额外返回 `locations`，其中含本地相对路径。需要分享时使用「导出脱敏线索」或 `redactedLocations(result)`。这份独立的 `location-review` 报告用本次体检的匿名编号表示原路径 `sources` 和额外路径 `extras`。一组中任一侧超过 1 条就无法唯一对应。`unmatched`、`noDigest`、`incomplete` 分别表示未找到、缺摘要、读取不完整。组内 `incomplete: true` 表示仍可能有其他候选。编号只在本次结果中有效，报告会透露数量与关联。普通 `redacted(result)` 输出仍保持原样。
- **旧版兼容**　输入继续接受 v1 数组和对象，不要求生产端增加选择范围字段。新代码使用 `compareCoverage`。为兼容已有集成，`compareReceipts` 保留旧的 `missing`、`added` 键，它们分别等价于仅在前次、仅在后次。两种调用经 `redactedComparison` 都会生成 v2 报告。读取既有 v1 对比报告的程序应按版本映射上述键，勿与目录体检分类混用。

## 边界

- 浏览器只提供用户选择的文件快照。无法发现空子目录或浏览器略过的文件。选错根目录会产生大量路径差异。目录按钮依赖浏览器的文件夹选择功能，内置示例需要 Web Crypto。
- 仅核对大小时只试读文件首字节，无法发现等长篡改或证明整段媒体可播放。内容校验依赖可信清单。重复表示字节相同，不能据此断定哪份应该删除。
- 单份清单限 32 MiB。先查清单内路径，再查额外文件。沿用原有摘要校验和同大小重复检查，对异常路径只补读与清单期望大小相符的额外文件，已算过的摘要会复用。大文件每次读取最多 4 MiB，完整比对仍须读完整个文件。点击「取消体检」后请重新选取输入。
- 明细会在本页显示所选测试文件的相对路径。导出只含版本、数量、问题类别和当次报告的匿名关联编号，不含源文件名、目录、哈希、时间和原始错误信息。报告仍会显示文件数量与副本关系。
- 页面没有上传接口、远程依赖或持久化存储。对话框中浏览器可能使用「上传」字样确认目录选择。本工具只读取所选文件，导出的 JSON 是一次独立下载。

## 离线测试

Node.js 22+ 的标准库即可运行 55 项合成测试。浏览器检查另需本机可解析的 Playwright 与 Chrome。测试在临时目录内生成样本，使用独立的离线上下文，检查双回执方向、旧清单、输入隔离、拖放、目录输入、下载脱敏、动画、筛选、分 P 范围、归档取消、前次清单转入目录体检和六档视口，最后比对源文件名称、字节哈希和修改时间。

```sh
node --test tests/*.test.cjs
node tests/browser.cjs
node tests/recovery-browser.cjs
node tests/locations-browser.cjs
```

单独运行 `node --test tests/locations.test.cjs` 可复验 14 项位置线索检查。对应浏览器测试用文件选择器载入合成清单和目录，覆盖取消后重试、读取失败、多组分页、两种匿名导出以及五档宽度。

三页练习包含 10 项 Node 检查。单独运行 `node --test tests/recovery.test.cjs` 即可复验。其浏览器检查覆盖五档宽度、首次体检前无文件读取、切换和重置，以及将两份下载的 JSON 导入原页面并核对脱敏报告。

## English

Try the [location exercise](index.html#locations). Compare four synthetic folders against one manifest. A missing or damaged path can have one or more possible copies among unlisted files. Only matching byte counts and full SHA-256 digests from completed entries qualify. The checker preserves all original findings, marks ambiguous or incomplete searches and exports the links separately using anonymous IDs. A match cannot establish that a file moved. To use the file pickers, run `node examples/create-locations.cjs`, load `examples/locations/manifest.json`, then select the `shared` subfolder.

Open [the three-page recovery exercise](recovery.html) to compare two synthetic ClipLoom 0.7.0 receipts. A later digest cannot establish what the earlier pending file contained. Check three in-memory folders against the same completed receipt. One matches, one differs by a single byte, and one lacks the second file. You can save both receipt projections and import them into the original comparison page.

Choose **回执对比** (Compare receipts) to inspect two v1 JSON manifests without reading the archive. Try the interrupted transfer and retry example, then select **旧版无摘要** to remove the digests. Choose **B 站分 P** to compare all three parts against a single selection. The v2 comparison report marks paths as beforeOnly or afterOnly. It cannot establish file deletion. Check the two sample folders against the full receipt to see how identical receipts can coexist with zero or two missing paths. Pending records remain inconclusive. Equal sizes require two matching SHA-256 digests to establish a content match.

Receipt Lens is a read-only, offline archive checker. Open the local `index.html` in a recent desktop Chrome browser. Play the built-in comparison, or select a test folder with a v1 manifest. You can also drop a JSON manifest first and then select its folder. Review missing, changed, extra and duplicate files, filter by status and download a redacted JSON report. The comparison uses two synthetic datasets. The app never repairs or deletes files. A size match alone cannot establish content integrity.
