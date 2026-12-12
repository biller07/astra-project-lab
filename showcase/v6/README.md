# 步数最少，代价就最低吗？

Route Race · A 38-second Chinese lesson and an offline, single-file player for all 108 weighted grids in Astra Project Lab 1.3.0. Compare steps, path cost and expanded nodes in BFS, Dijkstra and A*. All maps are synthetic.

[打开交互回放](routes.html) · [播放 38 秒短片](routes.mp4) · [简体中文字幕](routes.zh-Hans.vtt) · [封面](cover.png)

直接用现代浏览器打开 `routes.html` 即可，无需联网、安装、服务器或其他文件。讲解配有简体中文字幕，短片无音轨。MP4 已带画面字幕，VTT 用于读取和检索文字，播放时无需再叠一遍。

## 试着核对一个问题

1. 播放至第 10 秒，沿 R010 的 BFS 路线数橙色菱形。26 步踩了 7 格沙地，总代价为 26 + 7 × 4 = 54 点。
2. 点“同价异路”。Dijkstra 走 28 步踩 2 格沙地，A* 走 32 步踩 1 格沙地。多走的 4 步与少付的 4 点正好抵消。两条路线都花 36 点，分别扩展 217、92 个节点。
3. 点“反例”看 R023。三者重走同一路线，步数和代价都为 20，扩展数却各异。再点“不可达”看 R011，三者各扩展 69 个节点，步数与代价均无值。
4. 点“逐轮复验”进入当前地图终局。点“起点”后单步前进，或拖动进度条。可按组选择任一地图，或点选例说明下的编号。下方有数值表和可粘贴到 Route Race 1.3.0 的加权 RR1 码。返回讲解会恢复之前的位置。窄屏对照画面还可放大单个算法。

空格播放或暂停，左右键按秒或按轮移动。聚焦滑杆后，左右键可逐帧或逐轮移动。按钮、下拉框使用浏览器原生键盘操作。

## 取数与选择偏差

来源为 Astra Project Lab 1.3.0 的 `adbb3bbf459c88bf8d7fa0d3af6f1ba3679b4b74`，项目目录为 `route-race/`。以 `study/FROZEN.sha256` 锁定抽样计划、抽样代码、队列、算法、编码器与回放器，另对照 `study/analysis.js` 和 `study/results.json`。各源文件摘要保存在 [evidence.json](evidence.json) 的 `sources`，讲解与播放器只用其中的加权轨迹。

- 96 张主组地图取种子 2026121300–2026121395，每个种子取首次抽样。另 12 张用后续种子并封闭中间一列。两组分开。每张 23 × 15，固定 S 和 G，四邻移动。平地 1 点，沙地 5 点，起点免费。
- BFS 优先步数。Dijkstra 按累计代价。A* 在累计代价上加曼哈顿距离，分数相同时优先较小的估计余量，随后按加入顺序。邻居顺序为右、下、左、上。等价最优路径可能有不同步数。
- 每轮每种尚在搜索的算法确认一个节点。检查其相邻格才计扩展。到达终点时确认终点后停止，所以可达时扩展数比确认数少 1。无路时两个数量相同，路径为空，步数、代价和沙地数均为 null。进度条表示讲解位置或轮次，不能用来推断硬件耗时。
- 已知上一轮研究的结果，先将本次教学问题和筛选条件写入 [selection.json](selection.json)，再从 96 张主组加权地图中按编号取首个匹配。三个条件刻意挑出有助讲解的现象，不构成盲测、总体频率估计或普遍排名。

| 条件 | 全部匹配编号 |
| --- | --- |
| 可达，步数依次增加，BFS 代价高于另外两者，后两者同价，A* 扩展最少 | R010 |
| 可达，三者步数相同、代价相同、扩展数两两不同 | R023、R029、R092 |
| 不可达 | R011、R018、R035、R038、R053 |

## 离线复验与重建

以下命令均在此目录运行。使用 Node.js 20 以上，实测 24.22.3。已有证据即可重建 HTML 和字幕，基础测试只用 Node 标准库。

```sh
shasum -a 256 -c SHA256SUMS
node --test *.test.cjs
node build.cjs
node --test replay.test.cjs
```

独立数据测试从种子和 RR1 恢复地图，用松弛法计算最优值，再用独立队列逻辑检查全部加权访问序列和路径。测试还检查 912 帧状态、23,258 个可选轮次状态、字幕、MP4 容器和 AVC 图像。

可选的来源复验需要 Git 和含该提交的本地合集。默认读取此目录上两级的合集仓库 `../..`，或在命令末尾追加本地仓库目录。脚本只读指定提交的对象，不切换分支。先逐字节核对 108 张图两种计费下的 648 次搜索报告，再核对加权回放证据。第一条只核验，第二条重新生成证据。

```sh
node verify-inputs.cjs
node verify-inputs.cjs --write
node build.cjs
```

可选的浏览器测试使用本地可解析的 Playwright 和 Chrome。实测 Playwright 1.62.1、Chrome 158，启用离线上下文。浏览器脚本会在 `.build/` 下写入抽帧。第一条命令读取交付的 MP4，第二条命令重新编码并覆盖 MP4 和封面，需要支持 H.264 WebCodecs 的浏览器。

```sh
mkdir -p .build
TMPDIR="$PWD/.build" node browser.cjs --check-movie
TMPDIR="$PWD/.build" node browser.cjs --cover --movie
node --test *.test.cjs
```

抽查 13 帧，重复定位时画布像素应相同。对比解码帧和本机绘制画面的 RGB 通道平均绝对误差，逐帧阈值为 5，取值范围 0–255。系统字形或编码器不同可能导致视觉差异和文件摘要变化。交付清单只描述本次生成的文件。跨环境先以原始数值、路径和帧时序为准。

## 文件与许可

`film.js` 按帧绘图，`player.html` 提供控件，`build.cjs` 内嵌证据、绘图代码与许可。素材均为本地代码绘制，使用系统字体。MP4 封装器和部分重建测试沿用本组 V4 的 MIT 代码，本次脚本独立保存在此目录。沿用的 Route Race 数据和本次作品均按 [MIT](LICENSE) 提供。
