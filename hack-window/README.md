# Hack Window

An offline event filter for synthetic RSS feeds and a deadline calendar. Follow each item from its source to a decision, then move the clock to see which registrations close.

从两份 RSS 和一份专用截止日日历里找出尚可报名的线上赛事。同一活动反复出现时保留来源，日期有冲突时留给人复核。所有活动均为虚构。网页和命令行都能离线使用。

## 先看一次筛选

保留整个项目目录，用现代浏览器直接打开 [index.html](index.html)，点「重放筛选」。左侧是原始条目，右侧是处理结果，点击任意分组可过滤明细。页面支持减少动态效果，无需启动服务器。

默认参考时刻固定在 **2026 年 12 月 13 日 12:00，墨尔本**。11 条线索得到 3 场候选，另有 3 场待核实、2 条并入同一活动、1 场已截止、2 条不符合线上条件。

- 点选 **B03 无声剧场**。RSS 写 12 月 16 日，日历写 17 日，虽然链接一致，合并后仍需核实。
- 点选 **A03 纸上星轨**。日历日期和 RSS 换算后的本地日期一致，保留带时刻的记录，并标出关联的 C02。
- 在命令行把时钟推进到 15:30。**A01 潮汐档案**恰好截止，候选从 3 场减为 2 场，已截止从 1 场增为 2 场。

## 在本目录复验

命令行需要 Python 3.9+ 和系统 IANA 时区数据。默认只读 [fixtures](fixtures/) 内的三个文件。无需安装 Python 依赖。

```sh
python3 -B hack_window.py
python3 -B hack_window.py --at 2026-12-13T15:30:00+11:00
python3 -B hack_window.py --fixtures fixtures --demo
python3 -B -m unittest -v
python3 -B build_demo.py --check
```

`--at` 只改变当次运行，接受带 Z 或 ±HH:MM 的完整时刻。`--demo` 输出逐条 JSON，包含编号、标题、来源、报名截止、分类及理由。合并记录的 `merged_into` 指向主记录。自制夹具须沿用 [来源与格式说明](SOURCES.md) 中的三个文件名和字段。

[report.js](report.js) 保存默认样例的运行结果。改动默认样例后，运行 `python3 -B build_demo.py` 重新生成，再刷新页面。`--check` 仅核对页面数据与程序输出是否一致。发布前检查文件里只有可公开的虚构数据。

## 边界

只识别示例中的 RSS 文本和专用日历字段。仅有日期时保留来源日期，不推断午夜。去重按 HTTPS 链接进行，忽略片段和末尾斜杠，保留查询参数。链接不同可能漏合并，复用同一链接的不同届次也可能合错。入选仅表示样例标记为线上且报名时刻有效，作品投稿截止及资格需另行核实。

[MIT 许可](LICENSE) · [版本记录](CHANGELOG.md) · [来源说明](SOURCES.md)
