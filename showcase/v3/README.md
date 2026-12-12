# 同一组样例，再测一次

A 30-second, silent film and a standalone interactive replay of three synthetic comparisons in Astra Project Lab 1.1.0. The visuals and Simplified Chinese captions are drawn from the same frame sequence. No server or network is needed for playback.

- [播放 MP4](v3-replay.mp4) · 1280 × 720，24 帧/秒，720 帧，H.264，无音轨，已烧录简体中文字幕。
- [先猜再验证 · 3 题](v3-replay.html#predict) · 先判断再看证据，使用同一份合成输入和对应的前后两帧。可用 Tab 和回车键操作。退出练习后清除本轮选择。
- [打开交互回放](v3-replay.html) · 单文件，包括画面、样例和文字版。点击画面或播放键开始。可拖动时间轴、跳至章节、切换前后，或用左右键逐帧检查。
- [封面](v3-cover.png) · [八段字幕](v3.zh-Hans.vtt) · [输入与来源摘要](inputs.json) · [MIT 许可](LICENSE)

## 三次对照

全部输入来自 Astra Project Lab 1.1.0 已发布提交 `e875bebac1a5166962a4abd99a437550978b85ba`。原版与修订规则使用同一批合成输入。比较由固定版本的代码重新计算，画面是原创示意，图标、字形排布与动画由 Canvas 程序绘制。没有录制真实用户界面，也没有使用外部素材或嵌入字体。

| 片内时间 | 输入和变化 | 如何读数 |
| --- | --- | --- |
| 0–2.5 秒 | 片头 | 顶栏标注合成样例及提交短号 |
| 2.5–10.5 秒 | Receipt Lens 的两份回执只切换是否提供摘要。两份潮位表均为 956 字节，首个观测值从 159 厘米改成 155 厘米。 | 6 条路径中无法确认的从 4 条降到 2 条。实际比较完整 SHA-256，画面只截取前缀。相差 1 字节由逐字节检查验证。符号「?」「−」「变」「同」「+」分别代表无法确认、缺失、变化、一致和新增。 |
| 10.5–18.5 秒 | Deadline Lab 更正组首例原定 2027 年 1 月 10 日 22 点 UTC+08:00，新通知改为 12 日 20 点却缺少时区。修订规则保留未知。 | 固定更正组的 16 份日程中，匹配数从 9 增至 16。6 个参考答案为未知的样例中，缺乏依据的具体时刻从 2 个降至 0 个。修订时已看过首测结果，仅作回归验证。 |
| 18.5–26.5 秒 | Queue Clinic 的确认丢失日志与 Interview Replay 的题目逐字节一致。消息 M1 两轮各处理两次，加入退避和去重后写入从 2 次变为 1 次。 | 第 3 秒确认超时，第 5 秒重新投递，第 6 秒识别重复并跳过写入。片中秒数来自模拟器，横轴间距仅表示事件次序。 |
| 26.5–30 秒 | 汇总三组结果 | 仅说明合成输入下的差异，不能用于推断真实用户、模型或未见赛事的表现。 |

## 离线复验与重建

在本目录运行。普通测试和交互版重建只需要 Node.js 20 或更新版本，无需安装项目依赖。

```sh
node --test *.test.cjs
node build.cjs
```

`build.cjs` 将 `film.js`、`inputs.json` 与 `predict.js` 内联到 `player.html` 模板，并从同一时间表生成 WebVTT。重建只覆盖本目录的 `v3-replay.html` 和 `v3.zh-Hans.vtt`。单元测试核对完整帧序列的确定性、前后边界、字幕连续性、交互文件逐字节重建以及成片的轨道、编码、样本和时长。

若已配置 Playwright 和 Chrome，可在本目录运行 `node ../../gallery-smoke.cjs --predictions-only`，离线复验三种视口、键盘与前后帧、全部答对和全部答错、重练与返回。

如需从头重算三组输入，准备包含指定提交的本地合集 Git 历史、Python 3.9+ 及 IANA 时区库。在下方命令中将 REPO 替换为本地合集仓库位置。脚本仅从该提交读取 10 个文件并先验 SHA-256，无需切换分支，未读取当前工作树中的试验数据。默认只校验，加 `--write` 才会重建本目录的输入文件。

```sh
node verify-inputs.cjs REPO
node verify-inputs.cjs REPO --write
```

输入来源具体到文件的目录与 SHA-256 见 `inputs.json` 的 sources。回执复算使用 receipt-lens 的 core、sample 与 pair-sample，更正组使用 deadline-lab 的规则、日程与标签，消息复算使用 queue-clinic 的引擎及导出器和 interview-replay 的日志及分析器。均未复制项目工作树中的其他版本。

生成封面或 MP4 需要本地可加载的 Playwright、支持 H.264 WebCodecs 的 Chrome 和简体中文系统字体。无需独立安装视频处理器。以下命令中，第一行只测离线交互，第二行同时重建封面和视频。重建后再验收。

```sh
node browser.cjs
node browser.cjs --cover --movie
node --test *.test.cjs
```

脚本使用临时浏览器配置，页面处于离线模式。临时核对帧存入 `.build/`，无需分发。默认使用 Chrome，可用 CHROME_CHANNEL 选择已安装且兼容的 Playwright 浏览器通道。编码器由 `mp4.js` 调用，检查时间戳、关键帧、尺寸与编解码参数，封装单轨 MP4。输出前在浏览器中解码 10 个时点，与相应画布比较。不同系统字体与编码器可能造成像素和文件摘要变化。若无 H.264 编码器，仍可独立重建 HTML 与字幕。

[返回展台](../../index.html) · [首版 28 秒短片](../build-notes.mp4)
