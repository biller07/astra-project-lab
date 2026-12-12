# 确认丢失 · 两轮合成演示

这是固定选项的演示，未采集口述或个人答案。第一轮假设只要重新处理就会重新写入，第二轮逐条读日志后重新判断。

| 策略 | 判断 | 第一轮 | 第二轮 | 日志 | 事件时刻 |
| --- | --- | --- | --- | --- | --- |
| 修正前 | 重复处理 | 是 | 是 | 是 | start · 0s、3s |
| 修正前 | 重复写入 | 是 | 是 | 是 | apply · 1s、4s |
| 修正后 | 重复处理 | 是 | 是 | 是 | start · 0s、5s |
| 修正后 | 重复写入 | 是 | 否 | 否 | apply · 1s |

同一 M1 的 start 表示进入处理，apply 表示产生业务写入，dedup 表示跳过写入。每列独立按时间顺序阅读。

| 修正前 | 修正后 |
| --- | --- |
| 0s M1 enqueue | 0s M1 enqueue |
| 0s M1 start | 0s M1 start |
| 1s M1 apply | 1s M1 apply |
| 3s M1 timeout | 3s M1 timeout |
| 3s M1 retry | 5s M1 retry |
| 3s M1 start | 5s M1 start |
| 4s M1 apply | 6s M1 dedup |
| 5s M1 ack | 7s M1 ack |

[亲自试答](ack.html) · [查看离线事件快照](ack-trace.js)
