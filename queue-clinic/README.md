# Queue Clinic

**写入成功，确认却丢了。下一次重试会写几次？** 在同一条模拟时间线上，对照立即重试与有限重试、指数退避和幂等检查的组合。两侧使用相同输入，所有状态都可以回看。

**English.** Queue Clinic is a standalone offline simulator for asynchronous delivery failures. Open [index.html](index.html) locally, pick lost acknowledgement, malformed input or duplicate delivery, and play both strategies side by side. The timeline uses synthetic events. Counters describe this model only.

**[进入写入中断面试题](commit.html)**　让同一条 M1 分别走早记、晚记和原子处理。先选三组最终业务提交次数，再看消费者中断后究竟留下了什么。The [crash drill](commit.html) separates business commits, deduplication markers and queue acknowledgements. Predict before replaying.

![确认丢失场景第六秒，左侧已写入两次，右侧跳过重复写入](preview.png)

## 直接运行

用现代浏览器打开本目录 [index.html](index.html)。不需要服务器、账号、安装依赖或网络。界面为中文。

1. 选择 **确认丢失**，点“播放对照”。橙色代表立即重试，绿色代表有限次退避和幂等检查。轨道上的 M1 标记当前或最近一次事件所处的阶段。
2. 用“上一步”“下一步”或滑杆核对过程。键盘可聚焦滑杆后用方向键逐步查看。也可以展开“逐步记录”直接选行。
3. 点“看结局”查看最后一个事件。“重置”返回起点。下方七项统计始终是完整观察窗口的结果，上方两侧计数跟随播放进度。

## 写入中断 · 两分钟对照

从首页右上角点“写入中断面试题”，也可以直接打开 [commit.html](commit.html)。新练习按逻辑步骤推进，首页三个场景仍按模拟秒推进。

1. 选择 **两步之间**。三组各自处理同一条合成消息 M1，读到去重标记就跳过写入。比较哪一步先做。暂存内容还没有提交。
2. 分别预测最终业务提交次数。用 Tab 进入一组，空格或方向键选择，再点“锁定预测，开始回放”。预测只在本次页面中使用。
3. 点“看中断”，核对各组留下的业务、标记与确认。再用“下一步”走过超时、重投、查标记，直到队列确认。也可播放、暂停或用滑杆方向键逐帧核对。
4. 到结局后先口述 45 秒，再展开思路。改选 **确认前** 或 **不中断** 做对照，切换时会清空选择。

**口述题**　如果三组最后都收到一次确认，怎样判断漏写或重复写入？请用具体的中断位置、重投时看到的标记和提交编号解释。最后补充一个原子处理无法直接覆盖的外部效果。

首轮预测完成后，可查阅 [故障位置与逐步证据](MODEL.md)。网页只模拟一次中断，未调用真实队列或数据库。

## 用 SQLite 复核中断现场

做完预测后，在本目录用 Python 3.9+ 运行 [sqlite_check.py](sqlite_check.py)。第一条命令独立运行九组实验。第二条再用 Node.js 读取[网页引擎的九份日志](commit-traces.cjs)，核对中断和确认处的提交编号、标记及重投查询结果。

```sh
python3 -B sqlite_check.py
node commit-traces.cjs | python3 -B sqlite_check.py --compare
```

先在输出中找 `late/between`。第一次退出后，`first.writes` 已有 W1，`marked` 仍为 false。重投查不到标记，`retry` 为 miss，`final.writes` 多出 W2。换成 `early/between`，标记留在库里，业务却一行也没写。最后看 `atomic/between`，中断后两者都没留下，重投后只有 W1。

每组使用一个新临时目录和 SQLite 文件，每次处理都启动独立的 Python 子进程。只让实验子进程在预定位置突然退出，再重开数据库读取结果。程序结束时自动清理临时目录。原子组会在提交前用第二个连接确认两行都还不可见。此处只检验顺序消费、单条消息和同库事务。队列投递与确认仍由程序模拟，未测试并发、机器掉电或外部系统。

## 复现实验

确认丢失场景共 11 步。开始时，消息 M1 进入两侧队列。

| 位置 | 修正前 | 修正后 |
| --- | --- | --- |
| 第 3 步，1 秒 | 写入一次 | 写入一次 |
| 第 4 步，3 秒 | 确认超时 | 确认超时 |
| 第 7 步，4 秒 | 已重复写入 | 仍在等待重试 |
| 第 10 步，6 秒 | 已收到确认，共写两次 | 发现 M1 已生效，跳过写入 |
| 第 11 步，7 秒 | 保持完成状态 | 收到确认，共写一次 |

两侧都重投一次。修正后把确认从第 5 秒推迟到第 7 秒，消除重复写入靠的是已生效标记。改选 **重复投递**，两侧重投都是零，依然能观察到幂等检查的作用。

再选 **坏消息**。同一个缺字段的输入，在 10 秒窗口内分别触发 10 次和 3 次处理尝试。前者仍待重试，后者在第 9 秒进入死信队列。隔离保留了待排查的输入，未修复其内容。

## 用确认丢失日志练习面试

在本目录运行 `node ack-log.cjs`。[生成器](ack-log.cjs)分别运行 `engine.run('timeout', false)` 和 `engine.run('timeout', true)`，把完整的两组事件作为独立 JavaScript 脚本输出到标准输出。命令本身不写文件。Interview Replay 可直接使用其中的 `AckTrace.before` 和 `AckTrace.after`，无需加载模拟器。生成的脚本也支持 CommonJS 导出。

下表按各自发生顺序列出模拟秒数、消息标识和事件类型。**先沿一列往下读**。每列有 8 个事件，同一行的时间可能不同。界面的 11 步来自两侧按时间对齐后的结果。

| 修正前 | 修正后 |
| --- | --- |
| 0 M1 enqueue | 0 M1 enqueue |
| 0 M1 start | 0 M1 start |
| 1 M1 apply | 1 M1 apply |
| 3 M1 timeout | 3 M1 timeout |
| 3 M1 retry | 5 M1 retry |
| 3 M1 start | 5 M1 start |
| 4 M1 apply | 6 M1 dedup |
| 5 M1 ack | 7 M1 ack |

**修正后还能看到两次 `start`，修复有效吗？** 两次 `start` 表示同一消息进入处理流程两次。要判断是否重复写入，可以数一数 `apply`。两边第一次写入都在第 1 秒，确认丢失后都超时并重投一次。左侧第 4 秒再次写入。右侧多等 2 秒，第 6 秒发现 M1 已经生效，执行 `dedup` 跳过写入，第 7 秒确认。退避改变重试时间，幂等检查避免重复写入。

这份快照只包含本次模拟的 `time`、`id`、`kind`。从中可以核对事件顺序和次数，不能推断真实故障概率或并发写入的安全性。修改引擎后可重新生成并复验。

## 一次队列确认对应几次业务提交？

在本目录运行 `node receipt-log.cjs`。[生成器](receipt-log.cjs)使用相同的确认丢失场景，向标准输出打印独立脚本。它保留两侧各 8 条事件，只给 `apply` 附加合成业务回执。浏览器脚本可读取 `ReceiptTrace`，生成的脚本也支持 CommonJS。

| 策略 | 业务提交和回执 | 重投 | 队列确认 |
| --- | --- | --- | --- |
| 立即重试 | 第 1 秒 W1，第 4 秒 W2 | 第 3 秒 | 第 5 秒 |
| 退避与幂等检查 | 第 1 秒 W1，第 6 秒跳过写入 | 第 5 秒 | 第 7 秒 |

两侧均收到一次 `ack`，只看确认次数会漏掉左侧的第二次提交。回执编号在每侧从 W1 开始。W1 和 W2 的摘要相同，仍代表两次提交。右侧第二次处理命中 `dedup`，没有新增业务回执。

**证据边界**　生成器把 ASCII 字符串 `ABCD` 的 4 个字节作为固定样本，用 Node 内置加密模块计算 `expected.sha256`，再把长度与摘要附到每次模拟提交上。队列没有写入业务文件。回执由事件推导，只能用来练习核对提交历史，无法独立证明落盘成功或当前内容仍与提交时一致。

## 诊断坏消息为何停止重试

选择 **坏消息**，展开“逐步记录”。定位到第 27 步，右侧显示格式校验失败。点一次“下一步”到第 28 步，时间仍是第 9 秒，右侧消息已转入死信队列。点“看结局”到第 30 步，对照左侧第 10 秒的最后一次失败。

在本目录运行 `node poison-log.cjs` 可查看[生成器](poison-log.cjs)输出的独立脚本。它将两次模拟的全部事件保存在 `PoisonTrace.before`（30 条）和 `PoisonTrace.after`（10 条），观察窗口 `horizon` 为 10 秒。下列片段每行依次列出模拟秒数、消息标识、事件类型。

**立即重试的末四条记录**

```text
9 M1 fail
9 M1 retry
9 M1 start
10 M1 fail
```

左侧共有 10 次尝试（`start`），其中 9 次是重试（`retry`），首次处理也算一次尝试。第 10 秒只结算第 9 秒开始的尝试，窗口内没有下一次投递。记录到此结束，消息仍待重试。

**有限重试的全部记录**

```text
0 M1 enqueue
0 M1 start
1 M1 fail
3 M1 retry
3 M1 start
4 M1 fail
8 M1 retry
8 M1 start
9 M1 fail
9 M1 dead
```

右侧第 1、4 秒失败后分别等待 2、4 秒，共尝试 3 次、重试 2 次。第 9 秒先记录第 3 次失败，再记录隔离。保留两条同秒事件才能看清哪一步增加了死信计数。`dead` 表明该策略已停止自动重试，缺失的字段仍需排查。

## 离线复验

从本目录运行，核心测试仅使用 Node.js 内置模块，开发验证使用 Node.js 24。最后两条只在已有 Playwright 与本机 Chrome 时运行。

```sh
node --test test.cjs timeline.test.cjs ack-log.test.cjs poison-log.test.cjs receipt-log.test.cjs
node --test commit.test.cjs
node -e "const q=require('./engine.js'); for(const s of ['timeout','poison','duplicate']) console.table([q.run(s,false).stats,q.run(s,true).stats])"
node smoke.cjs
node commit-smoke.cjs
```

[模拟器](engine.js)生成事件与独立计数快照。[时间线](timeline.js)按模拟秒和同秒内的事件顺序对齐。同一秒可以有多步，空档会跳过，播放速度只影响阅读节奏。[浏览器检查](smoke.cjs)核对四档宽度、三种场景的逐帧状态和操作按钮，加 `--preview` 可更新预览图。

[中断模型](commit.js) 独立运行，[单元测试](commit.test.cjs) 核对三种策略与三种中断设置，[页面检查](commit-smoke.cjs) 覆盖预测、焦点、回放、复位及每一帧的三项状态。两套模型无跨项目运行依赖。

## 边界

原创单消费者串行内存模型，所有时间和故障均为教学设定。首页修正策略假定业务写入与幂等标记一起生效。中断题单独比较拆分写入和共同提交。未验证真实服务、并发、落盘恢复或死信重放，无法据此保证生产系统恰好执行一次。完整的计数定义和观察窗口见 [模型说明](MODEL.md)。

[版本记录](CHANGELOG.md) · [MIT 许可](LICENSE)
