# 数据来源与使用范围

## 随项目发布的内容

三份夹具均为本项目编写。「云帆」「追光」是虚构来源。活动、时间、链接与日历提醒均为测试数据，链接使用保留域名 `.example`。代码和原创夹具随项目采用 MIT 许可。运行期间只读本地文件，程序不会请求订阅源或打开活动链接。

| 文件 | 格式与字段 | 演示重点 |
| --- | --- | --- |
| [yunfan.xml](fixtures/yunfan.xml) | RSS 2.0 的 `title`、`link`、`description`，报名时刻标注 GMT | 跨日换算、到点关闭、线上条件不明 |
| [zhuiguang.xml](fixtures/zhuiguang.xml) | 同上，`Closes` 后接英文月份、日、年 | 有日期无时区、线下、未定日期 |
| [zhuiguang.ics](fixtures/zhuiguang.ics) | `VEVENT` 的 `SUMMARY`、`URL`、`DESCRIPTION`、`DTSTART;VALUE=DATE` | 跨格式合并、冲突、折行与提醒 |

仅在这份**专用于截止日的日历**里，`DTSTART` 代表截止日。普通日历的活动开始日期不能直接这样解释。同一链接同时提供日期和该日的明确时刻时，采用明确时刻。只有日期、时区不明或同一链接的时间相互冲突时，保留为待核。精确时刻统一换算成墨尔本时间，恰好到点即关闭。活动报名和作品交稿需分别核实。

## 可查阅的公开入口

本工具沿用原订阅原型的字段思路，公开入口只作格式背景。以下链接都由读者自行选择是否打开。

- [Hackathon Tracker 订阅说明](https://hackathontracker.com/alerts/)介绍新增赛事 RSS 和截止日日历。查阅其[使用条款](https://hackathontracker.com/terms/)与当时的访问规则后，再决定能否在其他项目中接入。
- [Brabble 开发者说明](https://brabble.ai/developers)提供 RSS 入口及署名要求。若另行接入，应核对当时的规则并保留相应来源与详情链接。

本版没有重新联网核验第三方许可，未打包任何第三方条目或缓存。MIT 许可不覆盖第三方网站、订阅数据或商标。请仅使用自制或获准使用的本地测试文件。
