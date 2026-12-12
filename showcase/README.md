# Development reel · 28 秒实测回放

这是一次项目迭代记录，使用独立图形渲染和数据回放。没有使用真实用户信息或归档内容。

| 秒 | 图像和数字的来源 | 复现 |
|---|---|---|
| 0–7 | [Pocket Peony](https://github.com/biller07/pocket-peony) 的六层花瓣参数模型 | 旋转模型、改变花开程度并沿花轴拆层。技术实现见本目录 flower.js |
| 7–14 | [ClipLoom 浏览器测试](https://github.com/biller07/cliploom/blob/main/tests/offline.cjs) 的四轮模拟媒体请求 | 运行对应仓库的离线浏览器检查 |
| 14–21 | 早期自建开发集，按阶段与取末字段的两种日期判断方式 | 在此目录运行 `python3 -B deadline_v0.py`。正确保留未知也算答对 |
| 21–28 | [Queue Clinic](../queue-clinic/MODEL.md) 的确认丢失样本 | 从初始状态重放到第 7 秒。观察写入次数与确认进度 |

早期日期实验仅改写了四条赛事日程中的时间字段。复核入口为 [Sentry](https://dev.to/challenges/sentry-2026-12-02)、[Diagrid](https://www.diagrid.io/advent-of-workflow)、[Cosmo](https://cosmohacks.devpost.com/rules) 和 [Twilio](https://twilio.devpost.com/rules)。另 12 个为合成案例。此次实验不能说明新文本中的正确率，不能据此决定是否仍可报名。请以各主办方最新页面为准。
