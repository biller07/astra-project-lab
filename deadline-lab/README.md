# Deadline Lab

An offline benchmark for submission deadlines. Compare a last-field baseline with a label-aware rule, inspect time zone ambiguities and score your own JSONL predictions against 16 synthetic timelines.

一份赛程最后写着 12 月 22 日，但作品在 19 日就已截止。**Deadline Lab** 用预先标注的合成时间表，检验程序能否分清投稿、报名和评审，并在证据不足时保留未知。

## 重放一次误判

保留整个目录，用现代浏览器直接打开 [index.html](index.html)。点「重放对照」，或用方格、左右箭头切换样例。无需启动服务器，页面支持减少动态效果。

| 样例 | 取最后一项 | 核对投稿标签 | 判断依据 |
| --- | --- | --- | --- |
| 01 评审在后 | 12 月 22 日 04:00 | 12 月 19 日 18:00 | 末项是评审开始时间 |
| 02 缺失时区 | 12 月 16 日 20:00 | 未知 | 结果公布时刻无法补足投稿时区 |
| 03 两份截止时间 | 12 月 12 日 00:00 | 未知 | 两个投稿时刻相差一小时 |
| 09 夏令时结束 | 未知 | 未知 | 当地时钟两次经过同一时刻 |

示例均按墨尔本时间展示。16 个固定样例中，末项基线匹配 **6/16**，投稿规则匹配 **16/16**。其中 9 个参考答案为未知，两种方法分别有 **6 次、0 次**在证据不足时仍给出时刻。匹配包括正确保留未知。两种方法共用同一个时间解析器。分数只反映这组公开回归样例，未使用模型或用户数据。

## 在本目录运行

使用 Python 3.9+ 标准库与系统 IANA 时区数据。

```sh
python3 -B deadline_lab.py
python3 -B deadline_lab.py --infer '投递截止=2026-12-18T23:00-08:00; 评审开始=2026-12-21T09:00-08:00'
python3 -B deadline_lab.py --zone UTC --infer '投稿截止=2026-04-05T02:15[Australia/Melbourne]'
python3 -B -m unittest -v
python3 -B build_demo.py --check
```

- 输入按 `标签=时刻` 编写，用中文或英文分号分隔。识别「投稿截止」「提交截止」「投递截止」「交稿截止」和 `submissions`、`submit by`、`submission deadline`。英文不区分大小写。单独的 `deadline` 不足以判定阶段。
- 时刻格式为 `YYYY-MM-DDTHH:MM[:SS]`，后接 `Z`、`±HH:MM` 或括在方括号中的 IANA 时区。时间无效、投稿字段互相矛盾、缺时区、夏令时跳过或重复该时刻，都会返回 `null` 和原因。
- `--zone` 只改变展示时区。`--demo` 导出含答案的比较结果。`python3 -B build_demo.py` 更新静态页面使用的 [report.js](report.js)，`--check` 只读比对。

## 复测外部答案

```sh
python3 -B deadline_lab.py --export
python3 -B deadline_lab.py --answers baseline | python3 -B deadline_lab.py --score -
python3 -B deadline_lab.py --answers rule | python3 -B deadline_lab.py --score -
```

`--export` 每行仅含 `id` 与 `timeline`。准备自己的答案时，每个编号写一行 JSON，仅包含 `id` 和 `answer`。后者须为带 `Z` 或 `±HH:MM` 的时间字符串，或 JSON 的 `null`。例如以下是两行节选。

```jsonl
{"id":"judging","answer":"2026-12-19T07:00Z"}
{"id":"missing-zone","answer":null}
```

完整 16 行保存为 `answers.jsonl` 后运行 `python3 -B deadline_lab.py --score answers.jsonl`，也可以用 `--score -` 从标准输入读取。按 UTC 时刻判分，顺序不限。重复、缺失、多余编号和格式错误会报错。答案公开，适合回归测试，无法据此推断未见赛事上的表现。

首版只处理结构化字段。自然语言、网页抽取、跨届活动和主办方公告真伪均在评测范围之外。有关固定答案的核算方法和时区依据见 [SOURCES.md](SOURCES.md)。

[MIT 许可](LICENSE) · [版本记录](CHANGELOG.md) · [合成样例](cases.json)
