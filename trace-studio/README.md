# Trace Studio

Trace Studio replays two benchmark runs as an eight-second comparison and exports a self-contained animated SVG. Open `index.html` in a modern browser. No server, build step or network connection is needed. The included numbers are **synthetic**.

Trace Studio 用中文界面回放两版测试结果。可以逐项核对失败、恢复通过和新增失败，也可以导出可独立打开的动画。

## 运行与演示

1. 保留本目录内的文件，双击 [index.html](index.html)。页面初始显示完整对比。点击播放，从变更前开始，用进度条、阶段按钮或倍速控件查看变化。
2. 选中「只看状态变化」。内置合成示例中，「配置解析」和「并发读取」从失败变为通过。通过数由 3/5 变成 5/5，没有新增失败。
3. 取消筛选。两版都通过的「冷启动」「批量写入」「缓存命中」合计从 1,264 ms 变成 948 ms，差值 −316 ms，相对基线为 −25%。另外两项即使记录了耗时，也不进入这个合计。
4. 点击「导出动态 SVG」，用支持 SMIL 的浏览器打开下载文件。第 0–2 秒展示 A 版，第 2–5 秒依次加入 B 版，第 5–8 秒显示汇总，之后循环。也可直接打开 [随附动画](examples/demo.svg)。

这些数值专为演示构造，不对应任何真实软件、模型或用户。状态变化来自输入中的通过标志，不能证明某次代码修改是变化的原因。

## 使用自定义数据

点击「导入数据」，粘贴一份 JSON 或选择本地 UTF-8 JSON 文件，再点击「生成回放」。下方为最小合成示例，完整示例见 [synthetic.json](examples/synthetic.json)。

```json
{
  "before": {
    "version": "build-a",
    "cases": [{"name": "解析", "ms": 8.25, "ok": false}]
  },
  "after": {
    "version": "build-b",
    "cases": [{"name": "解析", "ms": 9, "ok": true}]
  }
}
```

- 文件上限为 64 KiB。每版提供 1–12 项用例，两版名称集合相同。程序去除名称两端空白并做 Unicode NFC 规范化，同一版不允许重名。对比按变更前的顺序排列。
- 版本名最长 18 个字符，用例名最长 24 个字符。耗时为 0 到 999999.99 毫秒的数字，最多两位小数。通过标志为布尔值。导入校验失败时保留此前的回放。
- 页面将随附样例标明为合成数据。其他输入标为自定义数据，程序不核实来源。筛选只影响明细表。导出会包含全部用例名、版本名、通过状态和耗时，分享前请检查内容。
- 计算采用百分之一毫秒的整数求和。耗时差为后值减前值，变化率以两版均通过的前值合计为分母。分母为零时省略百分比，没有配对通过项时省略总耗时。

## 本地验证

在本目录用 Node.js 20 或更新版本运行。单元测试仅用内置模块。

```sh
node --test tests/*.test.cjs
```

如本机已有可被 Node.js 加载的 Playwright 和 Chrome，可选运行浏览器测试。测试使用临时浏览器配置、离线页面和合成数据，涵盖导入、错误提示、筛选、回放、实际下载后的 SVG 循环与窄屏布局。可将环境变量 `EVIDENCE` 设置为已有的输出目录以保留截图和动画。

```sh
node tests/offline.cjs
```

## 范围与局限

只展示给定的观测数据，不执行基准测试，也不做显著性检验。请自行控制测量环境和重复次数。页面不持久化导入内容。图表可能截断长名称，明细和 SVG 保留原始名称。SVG 使用系统字体，静态查看器可能只显示完整对比帧。导出为 SVG，未提供 MP4 编码。页面回放与导出的动画采用不同布局，使用相同数据。

[MIT 许可](LICENSE) · [变更记录](CHANGELOG.md)
