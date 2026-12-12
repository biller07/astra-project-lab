# Interview Replay

一次练一个岗位。用 2 分钟说清基础规则，3 分钟应对追问，5 分钟解释失败场景。每题先独立口述，再看同一问题的初答与改答，最后按可观察的细节自查。

**English.** Interview Replay is an offline bilingual practice room for automation, QA and front-end interviews. Open [index.html](index.html) locally and choose **English**. Pick a track, start the timer, answer aloud, open the follow-up and compare the scripted answers. Confirm your own checklist and export a Markdown review. No sign-in, recording or grading.

## 远端超时 · 同一日志能证明什么？

**[直接打开面试题](remote.html)**。完整保留本目录文件后，双击 remote.html 即可离线使用。也可以从首页进入“远端超时”。无需服务器、安装依赖或真实服务。

**English.** In the [remote timeout drill](remote.html), make a call from four local lines, then choose a policy. Inspect two possible remote histories and try an expired key or inconclusive lookup. Use **English** to switch languages without losing the current choice.

1. 给虚构画板增加一块蓝砖。K7 是业务标识，A1 是首个请求。只看本地四行日志，判断能否断言远端执行情况，再选一个处理方案。
2. 同时查看两种远端终态。对照首次凭证、后续操作、发送次数与最终业务次数。切换方案始终从原始超时点重算，结果不会叠加。
3. 依次改为“去重键过期”和“查询无结论”。它们分别聚焦依赖该条件的方案。改选其他方案可对照哪一项会受影响。展开 45 秒口述题解释原因。
4. Tab 或 Shift+Tab 移动，Enter 或空格选择。“重新判断”或刷新会清空进度。只使用原创合成记录，本地推演不发起远端调用，选择不写入文件、不进入常规复盘。

<details>
<summary>练习后展开 · 两种终态和两个失败样例</summary>

本地日志始终为 PLAN K7、SEND A1、TIMEOUT A1 和 PENDING K7。超时只表示本地没按时收到响应。A 的远端终态 CLOSED_EMPTY 明确保证 A1 未执行且不能再生效。B 的远端终态 APPLIED 带有 R1。R1 证明这次业务提交，响应丢失是单独设定的模拟故障。两个世界各自从空画板开始，凭证只在一条推演内编号。

| 方案 | A 未执行 | B 已执行，响应丢失 | 协作前提 |
| --- | --- | --- | --- |
| 无条件重试 | A2 新增 R1 | A2 新增 R2，共两次 | 远端没有用 K7 拦截重复。事后发现重复无法直接撤销 |
| 远端按稳定键去重 | A2 新增 R1 | A2 复用 R1，共一次 | 同一业务范围内从首次请求起复用 K7 和相同内容。远端将生效结果与映射原子记录，保留期覆盖重试 |
| 事后核对再决定 | 核实 A1 已关闭才补发 | 核实 R1 后停止，无需 A2 | 需要额外查询。只相信可信来源、匹配原请求与业务内容的明确终态 |

键过期只移除映射，先前提交仍存在。B 此时即使重用 K7 仍会多写一笔。查询无结论时两边都暂停，不自动重发。复盘者可以看到实际为 0 次和 1 次，调用方看到的都是 UNKNOWN。查询缺失、记录延迟或未到终态都无法证明没有业务效果。

[推演逻辑](remote.js) 限定单笔业务、最多补发一次、补发成功、没有并发。只让成功提交占用键，假定原子记录、同键同内容、终态可信。示例没有实际协议、凭证鉴真、跨系统事务或持久化，不能用于推断生产保证。运行时不依赖其他项目。

</details>

## 回执排错 · 同一告警，三种结果

**[开始排查](triage.html)**。打开本目录的 `triage.html` 或从首页选择“回执排错”。每例只提供 M1 超时、一次重投、告警页缺少业务回执和当前大小 4 B。先选择排查动作，拿到提交与内容两方面的证据再下判断。提交后可回看自己的排查顺序、完整摘要和事件序列。

**English.** Three synthetic cases start with the same alert. Choose checks, inspect commit receipts and compare the current digest. Make a diagnosis to unlock a replay of the queue events and a separate synthetic reading. Select **Next case** to try another outcome.

- **浏览器**　Tab 和 Shift+Tab 移动焦点，Enter 或空格选择。每次选择会把焦点移到新标题。播放日志时，可用滑杆的左右键逐事件移动，Home 和 End 跳到首尾。“重练本例”清空本例，“换一例”按顺序轮换。
- **中文终端**　从本目录运行 `node triage-terminal.cjs`，数字键直选，或用上下键加回车。PgUp 和 PgDn 翻页，q 退出。可用 `node triage-terminal.cjs --width=24` 检查窄屏。两种界面使用同一套[诊断逻辑](triage.js)。
- **隐私**　所有操作仅涉及随题的合成数据。“立即再投”只解释风险，不发起写入。选项只在内存中保留，不录音、不保存个人作答，也不进入常规复盘导出。

<details>
<summary>排查后展开 · 核对三例的证据</summary>

| 案例 | 业务回执 | 第 8 秒独立读数 | 可复核的判断 |
| --- | --- | --- | --- |
| 1 | 1 秒 W1 | ABXD | 提交一次，当前内容不匹配 |
| 2 | 1 秒 W1、4 秒 W2 | ABCD | 重复提交，当前内容匹配 |
| 3 | 1 秒 W1 | ABCD | 提交一次，当前内容匹配 |

每次 `apply` 对应一张合成回执。三例都有一次 `retry` 和一次 `ack`。第二例的两张回执摘要相同，仍对应两次提交。第一例的 W1 只描述提交时的内容，同长度变更需另查当前摘要。现有证据无法确定变化原因。

[本地快照](receipt-trace.js)由 Queue Clinic 的 `receipt-log.cjs` 基于原始确认丢失场景生成。前八条事件来自模拟队列。第九条 `inspect` 是面试题另加的合成读数。完整 SHA-256 由固定 ASCII 样本预先计算，[离线测试](triage.test.cjs)使用 Node 内置加密模块复算。没有真实文件、网络服务或独立的生产回执。专题运行不依赖另一个项目。

</details>

## 坏消息诊断 · 先预测再看事件

**[开始故障诊断](poison.html)**。可直接打开本目录的 `poison.html`。这是不限时的独立练习，保留原有确认丢失题和三条面试路线。

**English.** Predict the retry number, stop time and dead-letter state of a malformed message. Lock all four answers to inspect ordered events, then select a prediction to jump to its evidence. The trace is bundled locally. Only the active page holds your choices.

1. M1 缺字段，每次校验耗时 1 秒。对比立即重试和总计最多尝试 3 次的策略。填完四项，点“锁定预测，查看日志”。日志和结论只在锁定后显示。
2. 选择一条复盘结果，滑杆会定位到原始事件。逐步检查重试编号和死信状态。可以切换修正前后，每次切换从该策略第 1 条开始。
3. **键盘**　用 Tab 或 Shift+Tab 移动，方向键选择下拉选项，Enter 或空格启动按钮。锁定后焦点移到复盘标题。选中证据按钮后，滑杆可用左右键逐条前进或后退，Home 和 End 跳到首尾。重练后焦点回到第一题。
4. **隐私**　选项只存当前页面内存，不录音、不填写身份或自由文本，也不加入其他练习的导出。重练或刷新即可清空。

<details>
<summary>作答后展开 · 复现同秒内的两种状态</summary>

[合成事件](poison-trace.js)由 Queue Clinic 原始引擎运行坏消息场景生成，两侧共 40 条。选择第 3 项复盘结果。修正后第 9 条是第 9 秒的 `fail`，这时尚未进入死信队列。按右键，下一条同为第 9 秒，却是停止自动重试的 `dead`。这次失败属于第 3 次尝试、第 2 次重试。选择第 4 项，第 10 秒观察窗结束时，修正前只有 9 次重试，仍待重试。每侧分别从 1 编号，和双轨按秒合并的界面步数不同。

[诊断程序](poison.js)按事件顺序累计 `start` 和 `retry`，只在出现 `dead` 后标明已进入死信。固定的单消息串行模型不能说明真实系统的时间、并发和投递保障。

</details>

## 确认丢失

**[开始两轮限时题](ack.html)** · [查看合成回放](ack-demo.md)

**English.** In the lost-acknowledgement drill, predict whether processing and business writes repeat under two policies. Submit round one to reveal the two event streams. Reconsider each choice in round two. Each round lasts 60 seconds. Reading time between rounds is unlimited. The bundled trace works without Queue Clinic.

从首页选择 Queue Clinic 专题，也可以直接打开本目录的 `ack.html`。这道题独立于下方三条十分钟路线。原有自动化进阶题仍然保留。

1. **第一轮，60 秒。** M1 首次写入成功，但确认丢失。分别预测立即重投、退避且按消息标识去重这两种策略下，会不会重复处理和重复写入。先口述，再填四格。
2. **查看证据，不限时。** 提交或到时锁定第一轮。沿各列从上到下读 8 条事件，同一秒可以发生多个事件。找出两次开始处理的时刻，说明重投、开始处理和业务写入有什么区别。
3. **第二轮，60 秒。** 重新选择四格。复盘逐行对照两轮选择、日志判断和对应秒数。任一轮提前提交需先填满，超时的空项保留为“未答”。后台时间计入限时，切换语言不重置。
4. **复演。** 选择“重新练习”回到起点。“看合成示范”使用固定选项，展示一次把重新处理误判为重复写入的过程。选择只保留在当前页内存，无录音、文字输入、自动上传或个人成绩。此专题不会写入常规三题复盘。

**证据来源。** [事件快照](ack-trace.js)由 Queue Clinic 的 `ack-log.cjs` 离线运行同一合成输入的两种策略生成，仅保留顺序、模拟秒、标识和事件类型。本地[判断逻辑](ack.js)按同一 M1 的 `start` 和 `apply` 各自计数，超过一次才算重复。`retry` 表示重投，`dedup` 表示幂等跳过写入。串行模型的结果无法证明真实并发下的写入安全。题目运行和测试只用本目录文件。

![常规路线的两版回答与自查项](preview.png)

## 立即使用

下载完整目录，直接在现代浏览器打开 [index.html](index.html)。运行时无需服务器、网络或安装依赖。题目、示范和自评均可切换中英文。

| 方向 | 基础 · 2 分钟 | 进阶 · 3 分钟 | 挑战 · 5 分钟 |
| --- | --- | --- | --- |
| 自动化 | 清洗标签与顺序 | 超时重试 | 截断与内容校验 |
| QA | 整数边界 | 异步结果乱序 | 分页重复与缺失 |
| 前端 | 百分比换算 | 合并重绘 | 模态框焦点 |

1. 启动本题计时，口述方案。展开面试官追问，试着给出能推翻自己判断的输入。
2. 选择“对照初答与改答”。计时暂停，初答出现，约 2.2 秒后补上改答和证据边界。可立即跳到改答，启用减少动画时直接展示两版。
3. 按刚才说出的内容勾选三项自查，点“确认本题自评”。修改勾选后需要重新确认。可以跳过题目，导出时仍会标为待确认。
4. 点“下一题”继续，或“导出复盘”下载当前方向三题的 Markdown。复盘包含计时、追问、勾选、示范与下一轮提示。只保留当前页面内的状态，刷新后无法恢复。

## 一分钟复现实验

选择 **自动化 → 进阶 → 展开面试官追问**。合成任务首次提交超时，最多提交三次。点回放，比较以下两版。

| 观察点 | 初答 | 改答 |
| --- | --- | --- |
| 超时含义 | 直接判定失败 | 结果未知，任务可能已创建 |
| 重试办法 | 再提交 | 保持键和参数不变，最多再试两次 |
| 不支持去重时 | 没说明 | 查询任务状态，无法判断时暂缓提交 |

点“再放一次”可重看相同示范。未作答也可以检查 [合成导出样本](sample.md)。以上是固定教学文本，工具不会听取或评判回答。

## 离线复验

在本目录运行。核心测试使用 Node.js 内置模块，开发验证使用 Node.js 24。最后三条只在已有 Playwright 和本机 Chrome 时使用。

```sh
node --test test.cjs ack.test.cjs ack-page.test.cjs poison.test.cjs poison-page.test.cjs triage.test.cjs triage-page.test.cjs triage-terminal.test.cjs
node --test remote.test.cjs
node ack-demo.cjs
node sample.cjs
node smoke.cjs
node triage-smoke.cjs
node remote-smoke.cjs
```

- [远端超时测试](remote.test.cjs)核对共同日志、终态、重试次数、错误凭证与条件失效。[离线浏览器检查](remote-smoke.cjs)逐项比对两种语言下的 18 组结果、键盘操作、揭示时机和清空行为。
- [回执排错浏览器检查](triage-smoke.cjs)核对三例、长摘要、按键和日志回放。[终端测试](triage-terminal.test.cjs)覆盖数字键、方向键、翻页和中英文混排折行。
- [坏消息逻辑测试](poison.test.cjs)和[页面测试](poison-page.test.cjs)检查事件顺序、缺项、同秒状态、证据定位和清空。实际浏览器键盘检查在可选的 `smoke.cjs` 中。
- [限时题测试](ack.test.cjs)覆盖计时边界、空项锁定、重练和变更事件后的判断。[页面测试](ack-page.test.cjs)在内存模拟控件上按 HTML 顺序加载脚本，完整走两轮。运行 `node ack-demo.cjs > ack-demo.md` 可重建合成对照表。
- [测试](test.cjs)覆盖双语题库、计时、切换、复盘状态和导出。可用 `node sample.cjs > sample.md` 重新生成未评分样本。
- [浏览器检查](smoke.cjs)用隔离的离线环境验证四档视口、回放与实际下载内容。加 `--preview` 会更新本目录预览图。
- [题库](questions.js)是纯数据。[计时与复盘](session.js)可用注入的时钟测试。[页面逻辑](app.js)只在点击导出时生成本地文件。

## 范围与版本

常规路线的十分钟为三题口述时间之和。切题、切换到后台、查看示范、确认和导出都会暂停，时间到不自动跳题。重练只清空当前题。没有保存口述内容、自由文本或历史会话，也没有简历、身份与个人经历。计时按已用整秒展示，浏览器调度可能延迟刷新。

[版本记录](CHANGELOG.md) · [MIT 许可](LICENSE)
