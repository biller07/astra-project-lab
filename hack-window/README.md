# Hack Window

Replay synthetic notices against local RSS and calendar entries. Separate editions that share a URL, track registration and submission deadlines independently, and flag notices with no clear target. Runs entirely offline.

从两份虚构 RSS 和一份专用截止日日历出发，看看一则公告怎样改变筛选结果。候选仅供后续核实。工具不判断本人资格，也没有报名或提交功能。

## 同一网址，第七届撤回会影响第八届吗？

打开 [离线演示](index.html)，在公告时间线下展开「跨届对照」。两个虚构的灯影地图赛共用一个网址。旧版仅按网址合并，第七届公告 N81 一出现，第八届也被标成已撤回。新版先核对届次。三个按钮展示独立样例，不改变主图的 11 条订阅。

| 切换按钮 | 第七届 R07 | 第八届 R08 |
| --- | --- | --- |
| 标明第七届 | 应用 N81 撤回，待核 | A01 与 C01 同届，保留 2027 年 1 月 7 日 09:00 |
| 缺少届次 | 待核，未应用 N81 | 同样待核，不能确认撤回范围 |
| 第八届延期 | 已有的撤回记录保留 | 只应用 N82，改为 2027 年 1 月 9 日 09:00 |

时间均为墨尔本时间。第一、三项来自[同一份带届次公告](fixtures/editions/notices.json)的不同生效时刻。第二项在第一个时刻改用[缺届次公告](fixtures/editions/unscoped.json)。第七届的原订阅没有给出准确截止时间。

```sh
python3 -B hack_window.py --fixtures fixtures/editions --notices fixtures/editions/notices.json --at 2026-12-13T12:15+11:00
python3 -B hack_window.py --fixtures fixtures/editions --notices fixtures/editions/unscoped.json --at 2026-12-13T12:15+11:00
python3 -B hack_window.py --fixtures fixtures/editions --notices fixtures/editions/notices.json --at 2026-12-13T12:30+11:00
```

## 选一个时刻，看看旧日期何时失效

保留整个目录，用现代浏览器直接打开 [index.html](index.html)。无需服务器或网络。点选上方的时刻，展开「截止依据」，再点左侧条目切换赛事。右侧分类和下方明细会随之变化。按钮支持键盘操作，页面遵循系统的减少动态效果偏好。「重放筛选」重放当前时刻的分组。

全部检查点都在 **2026 年 12 月 13 日，墨尔本夏令时**。以下数字来自同一批合成线索。

| 回放时刻 | 看哪一条 | 新判断 | 仅原订阅的候选数 | 加公告后的候选数 |
| --- | --- | --- | ---: | ---: |
| 12:00 | 11 条原订阅 | 3 场候选，3 场待核，2 条合并，1 场截止，2 条排除 | 3 | 3 |
| 12:15 | A01 潮汐档案 | 公布交稿时间，报名仍在 15:30 截止 | 3 | 3 |
| 12:30 | A01 | 报名延期至 17:00，原定 15:30 的记录当即失效 | 3 | 3 |
| 13:00 | A02 栖木造物节 | 报名更正缺少时区，旧日期失效，待核 | 3 | 2 |
| 13:15 | A03 纸上星轨 | 报名撤回，关联日历 C02 的旧日期同时失效 | 3 | 1 |
| 13:30 | A01 | 交稿更正没有时区，报名虽有时刻，也先待核 | 3 | 0 |
| 14:00 | A01 | 新公告补齐时区，交稿为 12 月 17 日 09:00 | 3 | 1 |
| 15:30 | A01 | 已越过原截止点，延期仍有效 | 2 | 1 |
| 17:00 | A01 | 报名到点关闭，后续交稿日期不会重开报名 | 2 | 0 |

点回 12:00 可复查初始分组。B03 无声剧场与 C01 链接相同，日期却不同，保留两条证据供人工核实。A03 与 C02 的日期一致，采用有明确时刻的来源。

## 离线命令

需要 Python 3.9+ 和系统 IANA 时区数据，不依赖第三方 Python 包。在本目录运行。

```sh
python3 -B hack_window.py
python3 -B hack_window.py --fixtures fixtures --at 2026-12-13T15:30:00+11:00 --demo
python3 -B hack_window.py --notices fixtures/notices.json --at 2026-12-13T13:30:00+11:00
python3 -B hack_window.py --notices fixtures/notices.json --at 2026-12-13T15:30:00+11:00 --demo
python3 -B -m unittest -v
python3 -B build_demo.py --check
```

- 不传 `--fixtures` 和 `--notices` 时沿用原有三个输入及输出结构。默认参考时刻为 12:00。`--at` 接受带 Z 或 ±HH:MM 的时刻。公告生效和截止关闭均包含边界时刻。
- `--notices FILE` 只在本次计算加入指定的[合成公告](fixtures/notices.json)。`--demo` 输出 JSON。已接入公告的主记录中，`deadline` 是报名截止，`submission` 是交稿截止，`history` 给出每条证据及其失效时间。`source_deadline` 只留作追溯。原始合并关系由 `merged_into` 指向主记录。
- [report.js](report.js) 保留初始数据和九个检查点相对初始值的变化，另附三个跨届对照结果。运行 `python3 -B build_demo.py` 重新生成。`--check` 只读核对。网页的说明与检查点针对随附夹具，改编情景需同步检查标题及测试。

## 适用范围

仅支持[约定的字段和格式](SOURCES.md)，不解析自然语言公告。开始时间、个人资格、作品要求和代理政策需单独确认。没有交稿公告时仅判断报名时限。已公告的截止若不够明确，会保留疑点并阻止进入候选。兼容完全没有届次字段的旧数据。若同网址、同名的多届活动在旧数据里也没有互相矛盾的时间，程序无从区分，须人工补齐届次。链接不同仍可能漏合并。

[MIT 许可](LICENSE) · [版本记录](CHANGELOG.md) · [来源与格式说明](SOURCES.md)
