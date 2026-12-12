# Interview Replay

一次练一个岗位。用 2 分钟说清基础规则，3 分钟应对追问，5 分钟解释失败场景。每题先独立口述，再看同一问题的初答与改答，最后按可观察的细节自查。

**English.** Interview Replay is an offline bilingual practice room for automation, QA and front-end interviews. Open [index.html](index.html) locally and choose **English**. Pick a track, start the timer, answer aloud, open the follow-up and compare the scripted answers. Confirm your own checklist and export a Markdown review. No sign-in, recording or grading.

![自动化进阶题的两版回答与自查项](preview.png)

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

在本目录运行。核心测试使用 Node.js 内置模块，开发验证使用 Node.js 24。最后一条只在已有 Playwright 和本机 Chrome 时使用。

```sh
node --test test.cjs
node sample.cjs
node smoke.cjs
```

- [测试](test.cjs)覆盖双语题库、计时、切换、复盘状态和导出。可用 `node sample.cjs > sample.md` 重新生成未评分样本。
- [浏览器检查](smoke.cjs)用隔离的离线环境验证四档视口、回放与实际下载内容。加 `--preview` 会更新本目录预览图。
- [题库](questions.js)是纯数据。[计时与复盘](session.js)可用注入的时钟测试。[页面逻辑](app.js)只在点击导出时生成本地文件。

## 范围与版本

十分钟为三题口述时间之和。切题、切换到后台、查看示范、确认和导出都会暂停，时间到不自动跳题。重练只清空当前题。没有保存口述内容、自由文本或历史会话，也没有简历、身份与个人经历。计时按已用整秒展示，浏览器调度可能延迟刷新。

[版本记录](CHANGELOG.md) · [MIT 许可](LICENSE)
