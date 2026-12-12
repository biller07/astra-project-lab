# Deadline Lab

An offline benchmark for submission deadlines. Replay a correction that supersedes an earlier date, compare two rule versions with a last-field baseline, and score JSONL predictions on two independent sets of 16 synthetic timelines.

**一份更正把截止日改到了 12 日，却没有写时区。原来的 10 日还能用吗？** 旧规则报出了已经失效的 10 日。新版先处理更正，再检查它是否指向唯一时刻。这次应保留未知。

## 直接看前后对照

保留整个目录，用现代浏览器打开 [index.html](index.html)。无需服务器或联网。页面支持左右箭头和减少动态效果。

1. 默认进入「更正组」。在样例 01 点「重放对照」，可见原版采用旧日期，当前规则保留未知。
2. 点「下一次误报」来到样例 03。两份更正冲突，既不能取其中较晚的一份，也不能沿用原日期。
3. 点第 02 列查看跨日的更正。当地 2 月 17 日 19:40（UTC−05:00）换算为 18 日 00:40 UTC，即墨尔本 11:40。页面下方可对照事先写好的核算依据。
4. 第一行下拉框可以改成「取最后一项」。切回[原始组](index.html#original)可重放把评审当成投稿截止的例子。

### 固定回归集的结果

匹配按同一时刻或双方均未知计算。**误报**指参考答案为未知，却给出具体时刻，分母仅含未知样例。

| 数据集 | 方法 | 匹配 | 误报 |
| --- | --- | ---: | ---: |
| 更正组 | 取最后一项 | 6/16 | 5/6 |
| 更正组 | 原版规则 0.1.0 | 9/16 | 2/6 |
| 更正组 | 当前规则 0.2.0 | 16/16 | 0/6 |
| 原始组 | 取最后一项 | 6/16 | 6/9 |
| 原始组 | 原版规则及当前规则，各自 | 16/16 | 0/9 |

更正组的[日程](revisions/schedules.json)和[答案](revisions/labels.json)先单独封存，再由 0.1.0 逐条推断。新规则已针对首测暴露的问题做了调整。复测分数仅用于回归，不能估算未见赛事上的准确率。全部数据均为合成示例，没有模型或用户成绩。

## 命令行复验

在本目录使用 Python 3.9+ 和系统 IANA 时区库。无需第三方 Python 包。

```sh
python3 -B deadline_lab.py --set revisions
python3 -B deadline_lab.py --set original
python3 -B deadline_lab.py --infer '投稿截止=2027-01-10T22:00+08:00; 更正后的投稿截止=2027-01-12T20:00'
python3 -B deadline_lab.py --zone UTC --infer '投稿截止更正为=2027-02-17T19:40-05:00'
python3 -B -m unittest -v
python3 -B build_demo.py --check
```

命令行不指定 `--set` 时沿用原始组。`--zone` 只改变展示时区，默认墨尔本。`--demo` 导出所选组的完整对照数据。`python3 -B build_demo.py` 会根据两组实算结果重新生成 [report.js](report.js)，`--check` 只读核验。

### 输入约定

- 用中文或英文分号分隔 `标签=时刻`。普通投稿标签包括「投稿截止」「提交截止」「投递截止」「交稿截止」和 `submissions`、`submit by`、`submission deadline`。英文不区分大小写。
- 中文标签可加前缀「更正后的」「修订后的」「更正后」「修订后」，或后缀「更正为」「修订为」。英文可加 `corrected ` 或 `revised ` 前缀。明确的投稿更正整体取代普通投稿字段，排列顺序和日期早晚不代表版本。报名和评审更正对投稿无效。
- 时刻写成 `YYYY-MM-DDTHH:MM[:SS]`，后接 `Z`、`±HH:MM` 或方括号包裹的 IANA 时区。多条有效更正必须指向同一 UTC 时刻。缺时区、日期无效、夏令时跳过或重复、同级字段冲突都保留未知，不能回退到旧值。
- 仅支持固定结构化标签。未识别的更正措辞可能被忽略，导致沿用旧日期。程序不会从网页、自由文本或发布顺序推断哪一版有效。

## JSONL 导出与独立判分

```sh
python3 -B deadline_lab.py --set revisions --export
python3 -B deadline_lab.py --set revisions --answers previous | python3 -B deadline_lab.py --set revisions --score -
python3 -B deadline_lab.py --set revisions --answers rule | python3 -B deadline_lab.py --set revisions --score -
```

`--export` 每行仅含 `id` 和 `timeline`。用 `baseline`、`previous` 或 `rule` 生成预测，或准备自己的 UTF-8 答案文件。每行仅含 `id` 和 `answer`，后者为带 `Z` 或 `±HH:MM` 的时间字符串，或 JSON 的 `null`。以下为更正组的两行节选。

```jsonl
{"id":"fix-no-zone","answer":null}
{"id":"later-fix","answer":"2027-02-18T00:40Z"}
```

完整 16 行保存在 `answers.jsonl` 后，运行 `python3 -B deadline_lab.py --set revisions --score answers.jsonl`。也可传 `--score -` 从标准输入读取。顺序不限，重复、遗漏、多余、混组及格式错误会报错。

[MIT 许可](LICENSE) · [版本记录](CHANGELOG.md) · [来源、摘要和核算方法](SOURCES.md) · [原始组](cases.json)
