# Astra Project Lab · 十个可复现实验

[在线体验](https://biller07.github.io/astra-project-lab/) · [42 秒牡丹瓷短片](showcase/v10/peony.mp4) · [读回观赏卡](showcase/v10/peony.html) · [38 秒桥座短片](showcase/v8/bridge.mp4) · [三维核对](showcase/v8/bridge.html) · [38 秒路线短片](showcase/v6/routes.mp4) · [逐轮试跑](showcase/v6/routes.html) · [先猜再验证 · 3 题](showcase/v3/v3-replay.html#predict) · [30 秒短片](showcase/v3/v3-replay.mp4) · [逐帧对比](showcase/v3/v3-replay.html) · [首版短片](showcase/build-notes.mp4) · [本地入口](index.html) · [English](#english)

一次重试会不会重复写入？两份大小一样的文件，如何找出改动？最短的路线一定代价最低吗？这里把五组问题做成十个可以自己验证的项目。

[![一张花卡，还能转吗？青瓷绿牡丹的六层花瓣](showcase/v10/cover.png)](https://biller07.github.io/astra-project-lab/showcase/v10/peony.html)

**快速开始**　下载解压本仓库，在桌面浏览器打开根目录的 `index.html`。八个独立工具可以离线打开。ClipLoom 和 Pocket Peony 各有自己的仓库和发布包，点对应链接前往 GitHub。五支短片分别为 42 秒、38 秒、38 秒、30 秒和 28 秒，均为无声 MP4，自带中文解说文字。

| 项目 | 动手试一遍 | 可以检查的结果 |
|---|---|---|
| 01 [ClipLoom](https://github.com/biller07/cliploom) | 运行扩展的模拟归档流程 | 初次、重跑、缺项和遇验证时的写入差异 |
| 02 [Receipt Lens](receipt-lens/) | 打开合成示例，比较文件大小和内容校验 | 能否发现只改变一个字节的条目 |
| 03 [Pocket Peony](https://github.com/biller07/pocket-peony) | 在中英导览中转动六层花瓣、切换焦点 | 对比焦点顺序和重绘结果 |
| 04 [Arch Studio](arch-studio/) | 调节跨度、拱高和分段，分解后导出 | 参数、视图、模型顶点是否一致 |
| 05 [Hack Window](hack-window/) | 播放模拟赛事订阅的筛选过程 | 重复项、冲突时间和过期项如何处理 |
| 06 [Deadline Lab](deadline-lab/) | 切换含评审日期的用例 | 同一输入下两种规则的判定及依据 |
| 07 [Interview Replay](interview-replay/) | 按岗位选择问题，计时、自评、复盘 | 导出的 Markdown 是否包含选定的练习记录 |
| 08 [Queue Clinic](queue-clinic/) | 让第一个确认丢失，步进到重试 | 观察写入次数、重投和确认时间 |
| 09 [Trace Studio](trace-studio/) | 导入两版样本，导出 SVG 回放 | 排除失败项，检查同名用例是否配对 |
| 10 [Route Race](route-race/) | 在加权网格下比较三种路径搜索 | 同时观察步数、总代价与访问节点 |

## 1.16.0 · 两条公告同名，怎样只摘录东岸这一条？

在[公告收藏](hack-window/watch/index.html#pins)中把 09:00 的两条都收藏。切至 12:00，点击东岸的「单条摘录」。原链接末尾是 41，最近见到的时间是 10:00。试着选中全文或保存 TXT，检查里面有没有末尾为 42 的西岸链接。切换到 13:00 后重新摘录，对比两次看到的状态。

练习全部采用虚构公告。只想核对一条时可用 TXT，保留整组选择可用 JSON。页面不会自动发送或写入剪贴板。

## 1.15.0 · 标题改了，还能认出原来那条公告吗？

打开[公告收藏](hack-window/watch/index.html#pins)，在 09:00 收藏两条同名公告。10:00，东岸公告改了标题，原链接仍可对照。11:00 刷新失败，12:00 东岸公告移出本页。此时查看最近见到的时间，再切到 13:00 核对。五个时刻都用虚构数据，可以打印或导出当前时刻的收藏，刷新页面会重置练习。

## 1.14.0 · 看不到新公告，能说没有更新吗？

打开[采样恢复](hack-window/watch/index.html#recovery)，用「春日」走完四次尝试。第一次连不上，第二次查到零条，第三次只能看到旧结果，最后才看到一条新公告。将第三次故障改成「来源要求等 15 小时」，观察日期切换，再把关键词改成「巡展」。命中条数没变，具体公告却变了。可以导出合成时间和匹配记录，或直接打印。

## 1.13.0 · 为什么只选中一条公告？

打开[招标筛选](hack-window/watch/index.html#bids)，把「来源地区等于」从全国样本改为河南。对比洛阳沿河巡展、洛阳老街展陈和洛阳展陈保洁。三条标题都提到洛阳，只有第一条同时满足来源地区、主题和排除条件。试着取消排除物业、保洁，看看哪条会回来。练习使用八条虚构公告，支持导出和打印。

## 1.12.0 · 两次新见，四次再见

[打开四次走势](hack-window/watch/index.html#trend)。选「重新出现」，会看到山顶的猫。把 11:30 的覆盖范围从前三名缩到前两名，海风花店也会出现。14:00 的名次没动，变的是你手上那份对照。练习提供两组独立合成榜单，支持打印和导出。

## 1.11.0 · 累计星数和新增星数

[打开 Star 增量图](hack-window/watch/index.html#stars)。累计 Star 最多的 vase 从 90 颗降到了 88 颗。按「本次增量 ↓」重排，第一名变成从 12 颗升到 21 颗的 wave。把方向设为「上升或下降」，阈值选 6，再核对剩下的两个条目。切换到 09:00 查看首份样本，或切换到 11:00 查看失败时沿用的缓存。全部为合成数据。

## 1.10.0 · 两次快照

[打开新练习](hack-window/watch/index.html)。在 10:00 的样本里，洛阳的巡展公告同时符合两个条件。公告和仓库合计命中 6 次，按来源和链接去重后保留 5 条。勾选「只看发生变化的条目」，剩下 4 条。再切到 11:00，看看公告刷新失败后，时间和条目有没有被误改。

另有两组独立的抖音和知乎合成榜单。可以筛选上升或本次未见的标题，下载示例 JSON，或打印当前简报。练习使用虚构数据，不连接平台、读取个人关注记录或估算真实搜索量。[演示说明和测试方法](hack-window/README.md)。

## 1.9.0 · 把判断带回本机核对

[目录位置线索](receipt-lens/index.html#locations)　先看「一对一」，再切「同名反例」。缺失、损坏、额外的数量都不变，但内容相差一字节，候选就消失了。「多对一」可以查看为什么相同摘要也不能判定哪条路径曾经移动。只想练习可以一直用合成目录。

[日历导出](deadline-lab/calendar.html)　同一钟面的两个 02:25 相隔一小时。依次选择标有 +11:00、仅有地区名、标有 +10:00 的前三条公告，再推进核对时间。练习会显示每次能否导出及原因。可直接用文本编辑器查看合成 ICS 文件里的 UTC 时刻。

[并发写入](queue-clinic/race.html)　保留 ABABAB 顺序，先跑完一轮，再选 A 写入后中断。两种占位策略都能挡住重复，但只有一组能撤销未完成的占位。用 `python3 -B queue-clinic/race_check.py --verify < queue-clinic/race-example.json` 复核一组示例。

另有独立发布的 [Pocket Peony 1.3.0](https://github.com/biller07/pocket-peony/releases/tag/v1.3.0)。下载五层 OBJ 示例，或从自由展台导出自己的花形。模型使用 +Z 花轴和相对单位，花瓣与花心分组，曲面没有打印厚度。

## 1.8.0 一张花卡，还能转吗？

- [牡丹瓷观赏卡](showcase/v10/peony.html)　点「亲手试一试」，选分层卡，预览后按 Esc。再预览，应用视角后按一次 ←。方位变了，仰角仍是 0.065 弧度。1.1.0 的网页只能保存，1.2.0 能读回原卡。[影片](showcase/v10/peony.mp4)第 30 秒的 4° 重现的是发布前测试发现的问题。画面由几何模型重绘。可下载[中文字幕](showcase/v10/peony.zh-Hans.vtt)或查看[复验与重建步骤](showcase/v10/README.md)。
- [拱桥逐对装配](arch-studio/pairs.html)　把左右两块拱石一起放入。默认模型放完六对，还剩 1.174 米的内缘缺口。切换视角，观察红线长度和实际读数，最后放入拱顶石。仅作几何示意。
- [参赛条件练习](hack-window/eligibility.html)　六份合成公告中，原日程与加入延期后各有五场仍在报名时限内。核对是哪两场换了位置，再找出时间、费用与代理要求相互独立的证据。按条款名回看，再按 Tab 和 Enter 返回原引用。练习不连接报名网站。

## 1.7.0 换个人，能复现吗？

- [归档中断](receipt-lens/recovery.html)　把两份合成回执交给同伴，请对方判断第二项能否确认。再分别检查原样、改动一字节、缺一张色卡的目录。可单独下载 [39,830 字节的离线练习](https://github.com/biller07/astra-project-lab/releases/download/v1.7.0/Receipt-Lens-Recovery-0.4.0.html)。
- [时区八题](deadline-lab/clock.html)　先猜有几个有效时刻，再查看 UTC 候选与当地回算。留意豪勋爵岛和墨尔本切换的分钟数。
- [超时面试题](interview-replay/remote.html)　四行相同日志，两种远端终态。用三种策略核对写入次数，再切换到去重键失效或查询没有结论。
- [R010 竖版](trace-studio/examples/r010-weighted-tall.svg) · [横版](trace-studio/examples/r010-weighted.svg) · [R011 不可达](trace-studio/examples/r011-weighted.svg)　在 [Trace Studio](trace-studio/index.html) 导入 [R010 JSON](trace-studio/examples/r010.json) 即可自行生成。复制图底实验码，去掉换行，在 [Route Race](route-race/index.html) 载入并导出回放。跨项目测试会对 108 张地图的两种计费和横竖排版逐一核对，共 432 张图。
- [Pocket Peony 1.2.0](https://github.com/biller07/pocket-peony/releases/tag/v1.2.0) 可从原始 PNG 读回瓷花参数。把展台保存的卡交给导览，核对视角和釉色。

## 1.6.0 怎样验证修复真的生效了？

- [转了轴，为什么桥座仍缺面？](showcase/v8/bridge.html) 点「三维核对」，选「左桥座」和「前端」。同一姿态下，原版和仅转轴版都能看穿。切成三角面再导入后，桥座封闭。选「全桥」核对三次保存的 Model I/O 导入结果，开口边依次为 20、20、0。[实验条件与复验](showcase/v8/README.md) · [字幕](showcase/v8/bridge.zh-Hans.vtt)
- [两届赛事共用网址](hack-window/index.html)。展开「跨届对照」，检查撤回第七届时第八届的报名截止日期。去掉公告里的届次，观察为什么两届都要复核。样本均为合成公告。
- [写入中断面试题](queue-clinic/commit.html)。预测三种策略最后各提交几次，再看第一次中断留下什么。还可用 [SQLite 临时数据库](queue-clinic/README.md#用-sqlite-复核中断现场)重做九组实验，核对网页中的推演。

## 1.5.0 同一个例子，换一种检查方法

- [在小屏幕上读图](showcase/v6/routes.html)。点「逐轮复验」，在 BFS 和 A* 之间切换。320 像素宽的模拟视口里，默认网格从每格约 3.8 像素放大到约 13 像素。用键盘选「起点」再按 →，可以前进一轮。「静读」把原片的 11 条字幕变成 11 个停靠点。原片和 108 张地图不变。
- [在另一种坐标系里验桥](arch-studio/index.html)。选择「45% 示例」并导出 Y 向上三角面 OBJ。看[桥座端面对照图](arch-studio/import-check.svg)。本次 Model I/O 导入原版后出现 20 条开口边，仅改方向仍有 20 条，改用三角面后为 0。其他导入工具需单独核实。
- [把公告时间往回拨](hack-window/index.html)。在同一天的 13:30 和 14:00 之间切换。一个交稿时间缺少时区，候选从 1 变为 0。更正补齐后恢复为 1。到 17:00，报名关闭，候选又回到 0。这是六份合成公告的九次回放，未连接真实赛事。
- [ClipLoom 0.6.0](https://github.com/biller07/cliploom/releases/tag/v0.6.0) 的 Mac 示例用同一组文件切换回执范围，亲手对比「未检查」「缺失」与「不符」。

## 1.4.0 多走几步要多付多少？

- [路线讲解与交互回放](showcase/v6/routes.html)从 R010 开始。BFS 走 26 步，花 54 点。A* 虽然多走 6 步，却避开了 6 格沙地，一共省了 18 点。Dijkstra 走 28 步，代价也是 36 点。点「逐轮复验」选 R023，看看同一条路径能否对应不同的扩展数。108 张合成地图来自 1.3.0 的固定研究，讲解按现象选例。[复验方法](showcase/v6/README.md) · [字幕](showcase/v6/routes.zh-Hans.vtt)
- 在[分 P 对照](receipt-lens/index.html#parts)中保留同一对回执，切换「目录含 3 P」和「目录仅含 P2」。两项始终只在前次回执出现，实际目录体检却分别缺失 0 项和 2 项。脱敏对比报告改用 v2，目录报告继续用 v1。[迁移说明](receipt-lens/README.md#脱敏报告与接口兼容)
- [ClipLoom 0.5.0](https://github.com/biller07/cliploom/releases/tag/v0.5.0)支持按原始 B 站回执在 Mac 上离线核对。[Pocket Peony 1.0.3](https://github.com/biller07/pocket-peony/releases/tag/v1.0.3)让窄屏访客边调花瓣间距边看模型。

## 1.3.0 先做判断，再看证据

从[三道预测题](showcase/v3/v3-replay.html#predict)开始。每题先看一组证据，选一个结论，再切换画面核对变化前后。试着解释文件大小、时区和消息确认各自能证明什么。复盘只显示本轮判断，不会上传或保存选择。单独保存交互 HTML 也能离线练习。

- 在 [Arch Studio](arch-studio/index.html) 选「45% 示例」和「判断练习」。看拱顶石的上方向、纵深、正面法线和底边长度。每轮五个样本，有一个没有故障。答错时也能下载未改动的原始 OBJ。
- 打开[回执排错](interview-replay/triage.html)，先查提交记录和当前内容。重投不一定带来重复提交，当前摘要也不能告诉你历史提交次数。亦可运行 `node interview-replay/triage-terminal.cjs` 在终端练习。
- 在[固定地图对照](route-race/study.html)打开 R001 的加权地图。BFS 用 26 步，代价 62。Dijkstra 与 A* 都用 28 步，代价 36。可切换到等权模式再比较。96 份原始样本和 12 份人为隔断样本分开统计，结果限于这组地图和代价设置。

## 1.2.0 看三个变化

[逐帧对比](showcase/v3/v3-replay.html)可跳转文件比对、日期更正和消息重试三章。点击「切换前后」核对相同输入的两次结果。[30 秒 MP4](showcase/v3/v3-replay.mp4)已内置简体中文字幕，另有[字幕文件](showcase/v3/v3.zh-Hans.vtt)和[重建说明](showcase/v3/README.md)。片中数据来自合集 1.1.0 的固定合成样例。

- [OBJ 网格检查](arch-studio/index.html)中选择「45% 示例」再点「OBJ 检查」，分别改变轴向、尺度、绕序和底边。诊断针对本工具的几何约定，只改变副本，不影响当前导出。
- [坏消息诊断](interview-replay/poison.html)让你先给出四项预测，再看逐事件记录。到第 9 秒的失败事件时先停下，向右再走一步，检查同一秒内死信状态如何变化。
- [ClipLoom 0.3.0](https://github.com/biller07/cliploom/releases/tag/v0.3.0)产生的本地 SHA-256 回执可交给 [Receipt Lens](receipt-lens/index.html#compare)。避免分享真实回执，演示时直接使用内置样例。

## 1.1.0 动手试

- [回执对比](receipt-lens/index.html#compare)中将「含摘要」换成「旧版无摘要」。两份合成文件大小与修改时间完全相同，只有提供内容摘要时才能确认这次改动。
- 打开[截止日期更正组](deadline-lab/index.html)，点下一次误报。原版在 6 个证据不足的情形中有两次给出具体时刻，修复后复测为零。样本在修复前封存，修复时已查看结果，不能据此推断新日程的准确率。
- 在[确认丢失专题](interview-replay/ack.html)点「看合成示范」。观察第 5 秒的重投与第 6 秒的去重，然后对照[队列模拟器](queue-clinic/index.html)的原始事件。
- 在 [Route Race](route-race/index.html) 导出回放 JSON，在 [Trace Studio](trace-studio/index.html) 导入并生成回放。选择 A*，比较第 56 和第 57 轮。也可直接使用内置路线示例。
- 在 [Arch Studio](arch-studio/index.html) 选择「45% 示例」，下载 OBJ 后按[精度检查步骤](arch-studio/README.md)核对模型与当前姿态。

## 验证及演示数据

用支持 IANA 时区的 Python 3.10+ 及 Node.js 22+，运行 `python3 -B check.py` 检查八个目录的离线测试、网页引用和跨项目数据。运行 `node --test showcase/v3/*.test.cjs showcase/v6/*.test.cjs showcase/v8/*.test.cjs` 检查早期短片和交互版。新版短片见[独立复验说明](showcase/v10/README.md)。另装 Playwright 和桌面 Chrome 后可运行 `node gallery-smoke.cjs`，测试三种视口、筛选、短片播放、OBJ 下载及跨页面回放。各项目的使用说明列出具体测试边界。

要单独复核两组工具的衔接，运行 `node --test integration.test.cjs`。测试会重新生成队列模拟日志并逐字节对照面试题，还会从 Route Race 生成 4 种地图预设与 4 个种子组合的回放，交给 Trace Studio 独立复算。另测不可达和手工编辑的地图。预设可能忽略种子，16 组输入不代表 16 张不同地图。另有 108 份预先固定的地图，逐一在两端核对六次搜索的路径代价、步数、访问和扩展节点数。队列排错题还会将三组模拟提交与当前内容交给 Receipt Lens 核对。测试只使用本地合成数据。

- [短片](showcase/build-notes.mp4)四段分别是程序化花瓣拆层、合成归档的新增请求、早期日期实验、模拟消息确认丢失。图表是结果回放。重绘需要 Node、@napi-rs/canvas、可用中文字体与支持 H.264 的 FFmpeg。在根目录运行 `node showcase/reel.cjs /path/to/ffmpeg`。渲染器来自上述 Pocket Peony，保留 MIT 许可。
- [片中日期实验](showcase/README.md)的 16 条固定输入是早期开发集，包含四条公开日程改写和十二条构造样例。片中 6/16 与 16/16 只反映该次回归。可发布版 Deadline Lab 使用独立的合成数据与更严格的标签。两个分数不能相互替代。
- 所有界面示例和性能输入只用于说明方法。演示和源码由 AI 辅助制作，呈现任务与项目迭代，不用于给模型评级。工具不需要上传个人文件。使用本地导出时，请自行保管记录。

## English

[Prepare a one-notice handoff](hack-window/watch/index.html#pins). Pin both fictional notices at 09:00, move to 12:00, and open the east bank excerpt. The link ends in 41 and the last sighting was at 10:00. Save the text, check that the west bank link is absent, and repeat at 13:00. The page sends nothing and leaves the clipboard untouched.

[Follow two notices with the same title](hack-window/watch/index.html#pins). Pin both at 09:00 and follow their original links across five fictional snapshots. Check the last successful observation when a refresh fails or a notice leaves the page. Print your selection or export it as JSON before reloading the exercise.

[Replay a failed refresh](hack-window/watch/index.html#recovery). Follow four fictional attempts to load tender notices. Distinguish an unavailable sample from a valid search with zero matches. Change the retry period to cross midnight, then compare the recovered data with the last successful sample. Export the selected step as JSON or print the report.

[Explain a tender shortlist](hack-window/watch/index.html#bids). Follow eight fictional notices through location, subject and exclusion filters. Compare a city mentioned in the title with the exact region supplied by the source. Each rejected row lists all failed checks. Export the visible rows or print the report offline.

[Compare two rankings with four observations](hack-window/watch/index.html#trend). Reduce coverage in the third sample from three titles to two. The last ranking stays fixed, yet its leading title now looks like a returning entry. Each scenario uses fictional data, with gaps preserved in the JSON export.

[Compare total stars with gains](hack-window/watch/index.html#stars). Switch from cumulative counts to signed changes and filter by magnitude. A missing earlier observation keeps its own label. The chart, downloadable JSON and printable summary use fictional data.

[Compare two snapshots](hack-window/watch/index.html). Six matches point to five distinct entries. Toggle changes, simulate a failed refresh and compare two independent synthetic topic rankings. All examples are fictional. The exercise makes no platform requests.

**Three new exercises** · [Check file locations](receipt-lens/index.html#locations) with full hashes, [export a deadline](deadline-lab/calendar.html) only after resolving its UTC instant, and [interleave two consumers](queue-clinic/race.html) before verifying the result with SQLite. All three exercises use synthetic data and work offline.

[Turn a saved peony](showcase/v10/index.html) with two synthetic cards from Pocket Peony 1.1.0. Compare a cancelled preview with an applied view, then rotate the model. You can also [assemble an arch in pairs](arch-studio/pairs.html) or [check six fictional competition notices](hack-window/eligibility.html) against their original terms.

Try the [bilingual timeout exercise](interview-replay/remote.html#en). Read the local log, choose a retry policy, then compare two remote histories and their receipts.

Ten small projects, five pairs of engineering questions. Download and extract this repository, then open `index.html`. Eight browser demos work locally. The two separately released projects are linked above. Try [three prediction questions](showcase/v3/v3-replay.html#predict) before watching the 30-second comparison. Explore [108 weighted maps](showcase/v6/routes.html) or [compare receipt coverage with two directories](receipt-lens/index.html#parts). Switch to 静读 for 11 stills with captions. Try the Y-up triangle export in [Arch Studio](arch-studio/index.html) and step through six synthetic notices in [Hack Window](hack-window/index.html). Compare [three captured 3D imports](showcase/v8/bridge.html), or [predict a consumer crash](queue-clinic/commit.html) and check the results against temporary SQLite databases. All five silent films include Chinese captions. The code and fixtures are intended for reproducible practice. Results on the fixed examples are not predictions of real-world performance.

MIT for original code. See individual license and source notes for details.
