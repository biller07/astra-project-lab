# Hack Window

Practice checking eligibility against six fictional contest notices. Compare deadlines with individual entry, attendance, cost, AI, delegation and personal declarations. The original timeline and edition replay remain available offline.

从两份虚构 RSS 和一份专用截止日日历出发，看看一则公告怎样改变筛选结果。候选仅供后续核实。工具不判断本人资格，也没有报名或提交功能。

## 两次快照之间，发生了什么？

打开[两次快照](watch/index.html)，可以复现公告筛选、仓库星数和两份合成榜单的变化。所有数据均为虚构。练习不连接平台，不读本机记录，不保存个人条件。这里用北京时间，赛事时间线另用墨尔本时间。

1. 先看 10:00。按洛阳、巡展和 Swift 三组条件得到 6 次命中。洛阳巡展公告同时符合两组，合并后共有 5 条。点「只看发生变化的条目」，留下 4 条。郑州的公告仅在上一份出现，另列且不计入本次数量。
2. 保持勾选，切到 09:00。首次采样还无法给出变化。再切到 11:00。公告刷新失败，继续展示 10:00 的样本和 09:00 的对照。仓库的星数变化只在两份样本都出现时计算。
3. 切换「抖音榜」和「知乎榜」，筛选「上升」。两组虚构榜单各有一个标题上升，分别上升 1 位和 2 位。不能从榜单名次、热度或 Star 反推出搜索量。
4. 可打印当前简报，或导出标有「合成」的 JSON。选项仅在当前页面生效。样本链接使用保留的无效域名，仅用于标识条目。

在 Hack Window 目录运行 `node --test watch/model.test.cjs`。若已安装 Playwright 和 Chrome，可用 `node watch/smoke.cjs` 离线测试键盘、导出和打印布局。

## 先试一题 · 时间还够，条件也合适吗？

保留整个目录，直接打开 [参赛条件练习](eligibility.html)，或从原筛选页右上角点「条件练习」。无需网络、服务器或开发环境。

1. 假设你希望单人、全程线上、免费参赛，并用生成式 AI 画草图后披露用途。另查能否委托他人报名、是否必须本人作出声明。练习不需要任何个人资料。
2. 阅读公告摘录。逐项选「是」「否」「未说明」或「有冲突」。最后一项问的是**是否必须本人声明**。选「是」表示仍有本人步骤。
3. 点「核对六项」，分别查看时限、本人方案和代办边界。点每项下方的条款名即可回到对应依据。例如在折纸海港的代理条件下打开「同版附件 2」，读完点「返回第 5 项」就能回到刚才的引用。使用键盘时按一次 Tab，再按 Enter 即可返回。切换「只看原日程」与「加入延期公告」，比较同一时刻的两个判断。
4. 核对完六题后查看对照表。点题名可回到该题，「重做本题」只清除该题。选择只存在当前页面内存中，刷新清空，不计算总分。

试试灯塔拼图和薄雾书签。允许使用 AI 能推出允许代理报名吗？允许代交材料能推出允许代签吗？本练习把条款范围和实际委托分开，即使全部条件相符也没有取得授权或完成报名。

### 复验条件练习

在项目目录用 Python 3.9+ 和系统 IANA 时区数据运行。练习的四份日程文件和[结构化条款](fixtures/eligibility/rules.json)均为原创合成输入，与原时间线分开。

```sh
python3 -B eligibility.py
python3 -B eligibility.py --demo
python3 -B eligibility.py --check
python3 -B -m unittest -v
```

`--demo` 输出完整的六题 JSON，含逐项判断、条款引用以及同一时刻的两份日程判断。`--check` 只读比对页面数据。调整本地练习后用 `python3 -B eligibility.py --build` 重建 [eligibility-data.js](eligibility-data.js)，不会覆盖旧回放。时间由原筛选程序算出，条款由人工编写并预先标明含义，详见[依据与限制](SOURCES.md)。

如果本机已有 Node.js、Playwright 和 Chrome，可运行 `node eligibility-smoke.cjs`。它使用临时浏览器配置，在四档窗口宽度下逐条核实六题的 36 个选择和 37 条引用。每次都用键盘跳到公告并返回原按钮。还会检查切换日程、重做一题和刷新清空。所有输入来自同一组合成条款。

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
