# Queue Clinic

**写入成功，确认却丢了。下一次重试会写几次？** 在同一条模拟时间线上，对照立即重试与有限重试、指数退避和幂等检查的组合。两侧使用相同输入，所有状态都可以回看。

**English.** Queue Clinic is a standalone offline simulator for asynchronous delivery failures. Open [index.html](index.html) locally, pick lost acknowledgement, malformed input or duplicate delivery, and play both strategies side by side. The timeline uses synthetic events. Counters describe this model only.

![确认丢失场景第六秒，左侧已写入两次，右侧跳过重复写入](preview.png)

## 直接运行

用现代浏览器打开本目录 [index.html](index.html)。不需要服务器、账号、安装依赖或网络。界面为中文。

1. 选择 **确认丢失**，点“播放对照”。橙色代表立即重试，绿色代表有限次退避和幂等检查。轨道上的 M1 标记当前或最近一次事件所处的阶段。
2. 用“上一步”“下一步”或滑杆核对过程。键盘可聚焦滑杆后用方向键逐步查看。也可以展开“逐步记录”直接选行。
3. 点“看结局”查看最后一个事件。“重置”返回起点。下方七项统计始终是完整观察窗口的结果，上方两侧计数跟随播放进度。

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

## 离线复验

从本目录运行，核心测试仅使用 Node.js 内置模块，开发验证使用 Node.js 24。最后一条只在已有 Playwright 与本机 Chrome 时运行。

```sh
node --test test.cjs timeline.test.cjs
node -e "const q=require('./engine.js'); for(const s of ['timeout','poison','duplicate']) console.table([q.run(s,false).stats,q.run(s,true).stats])"
node smoke.cjs
```

[模拟器](engine.js)生成事件与独立计数快照。[时间线](timeline.js)按模拟秒和同秒内的事件顺序对齐。同一秒可以有多步，空档会跳过，播放速度只影响阅读节奏。[浏览器检查](smoke.cjs)核对四档宽度、三种场景的逐帧状态和操作按钮，加 `--preview` 可更新预览图。

## 边界

原创单消费者串行内存模型，所有时间和故障均为教学设定。假定业务写入与幂等标记一起生效。本版未验证真实服务、并发、持久化、故障重启或死信重放，无法据此保证生产系统恰好执行一次。完整的计数定义和观察窗口见 [模型说明](MODEL.md)。

[版本记录](CHANGELOG.md) · [MIT 许可](LICENSE)
