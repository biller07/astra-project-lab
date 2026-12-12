# Receipt Lens · 归档文件体检

选一个测试目录，与 JSON 清单核对。文件明细会列出缺失项、大小或内容不符的文件、清单外文件和内容相同的副本。整个过程在浏览器本地进行，源文件只读。

**[打开入口](index.html)**　·　[整理后预览](docs/after.png)　·　[小屏预览](docs/mobile.png)　·　[English](#english)　·　[版本记录](CHANGELOG.md)　·　[MIT](LICENSE)

![整理前的合成归档，两个文件缺失，一份潮位表等长改写，另有两个额外文件，其中一份重复](docs/before.png)

## 先用示例试一次

1. 保留本目录中的 HTML、CSS、JS 和 SVG 文件，用新版桌面 Chrome 打开本地 `index.html`。无需安装应用、启动服务器或登录。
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
| 缺失 | 已完成的清单记录找不到对应路径 |
| 损坏 | 实际字节数不符，或字节数相同而 SHA-256 不符 |
| 额外 | 所选文件未被清单列出 |
| 重复 | 同大小且 SHA-256 相同的每组中，除参照文件外的副本。优先以清单内通过的文件作参照 |
| 待核查 | 写入未完成、读取失败，或在没有摘要时修改时间无法核实或不一致 |

## 边界

- 浏览器只提供用户选择的文件快照。无法发现空子目录或浏览器略过的文件。选错根目录会产生大量路径差异。目录按钮依赖浏览器的文件夹选择功能，内置示例需要 Web Crypto。
- 仅核对大小时只试读文件首字节，无法发现等长篡改或证明整段媒体可播放。内容校验依赖可信清单。重复表示字节相同，不能据此断定哪份应该删除。
- 单份清单限 32 MiB。需要比对摘要或检查同大小候选时才做完整哈希。大文件每次读取最多 4 MiB，处理大量文件时可点击「取消体检」。
- 明细会在本页显示所选测试文件的相对路径。导出只含版本、数量、问题类别和当次报告的匿名关联编号，不含源文件名、目录、哈希、时间和原始错误信息。报告仍会显示文件数量与副本关系。
- 页面没有上传接口、远程依赖或持久化存储。对话框中浏览器可能使用「上传」字样确认目录选择。本工具只读取所选文件，导出的 JSON 是一次独立下载。

## 离线测试

Node.js 22+ 的标准库即可运行 15 项合成测试。浏览器测试另需本机可解析的 Playwright 与 Chrome。它在临时目录内生成样本，使用独立的离线上下文，检查拖放、目录输入、下载脱敏、动画、筛选和四档视口，最后比对源文件名称、字节哈希和修改时间。

```sh
node --test tests/*.test.cjs
node tests/browser.cjs
```

## English

Receipt Lens is a read-only, offline archive checker. Open the local `index.html` in a recent desktop Chrome browser. Play the built-in comparison, or select a test folder with a v1 manifest. You can also drop a JSON manifest first and then select its folder. Review missing, changed, extra and duplicate files, filter by status and download a redacted JSON report. The comparison uses two synthetic datasets. The app never repairs or deletes files. A size match alone cannot establish content integrity.
