"""用合成时间表比较末项基线与投稿截止规则。所有计算均在本机完成。"""

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import NamedTuple
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


LABELS = {
    "投稿截止", "提交截止", "投递截止", "交稿截止",
    "submissions", "submit by", "submission deadline",
}
# Only full submission labels can supersede a deadline. A correction to
# registration or judging must never override the submission time.
ZH = {key for key in LABELS if not key.isascii()}
EN = LABELS - ZH
CORRECTIONS = (
    {prefix + key for key in ZH for prefix in ("更正后的", "修订后的", "更正后", "修订后")}
    | {key + suffix for key in ZH for suffix in ("更正为", "修订为")}
    | {prefix + " " + key for key in EN for prefix in ("corrected", "revised")}
)
DATASETS = {"original": "原始组", "revisions": "更正组"}
METHODS = {"baseline": "末项基线", "previous": "原版规则", "rule": "当前规则"}
ROOT = Path(__file__).resolve().parent
UTC = timezone.utc
# Match the declared clock range before fromisoformat can normalise 24:00.
STAMP = re.compile(
    r"(?P<wall>[0-9]{4}-[0-9]{2}-[0-9]{2}T(?:[01][0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?)"
    r"(?:(?P<offset>Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])|\[(?P<zone>[^]]+)\])?"
)


def zone(name):
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        raise ValueError("找不到时区，请检查 IANA 名称和本机时区库。") from None


class Conversion(NamedTuple):
    assumed: datetime
    utc: datetime
    returned: datetime

    @property
    def valid(self):
        return self.returned.replace(tzinfo=None) == self.assumed.replace(tzinfo=None)


def conversions(stamp, *, require_offset=False):
    """Keep each round trip, including unsuccessful and duplicate trials."""
    match = STAMP.fullmatch(stamp) if isinstance(stamp, str) else None
    if not match:
        raise ValueError("需要完整的日期、时分与时区。")
    wall, offset, name = match.groups()
    try:
        clock = datetime.fromisoformat(wall)
    except ValueError:
        raise ValueError("日期或时刻无效。") from None
    if offset:
        suffix = "+00:00" if offset == "Z" else offset
        inputs = [datetime.fromisoformat(wall + suffix)]
    else:
        if require_offset or not name:
            raise ValueError("缺少明确的时区偏移量。")
        tz = zone(name)
        inputs = [clock.replace(tzinfo=tz, fold=f) for f in (0, 1)]
    trials = []
    for assumed in inputs:
        utc = assumed.astimezone(UTC)
        trials.append(Conversion(assumed, utc, utc.astimezone(assumed.tzinfo)))
    return trials


def utc_candidates(trials):
    """Compare in UTC. Two local times with different folds can compare equal."""
    return sorted({t.utc for t in trials if t.valid})


def instant(stamp, *, require_offset=False):
    """Return UTC only when the input identifies one unique instant."""
    valid = utc_candidates(conversions(stamp, require_offset=require_offset))
    if not valid:
        raise ValueError("当地时钟跳过了这一时刻。")
    if len(valid) > 1:
        raise ValueError("当地时钟两次经过这一时刻，需注明偏移量。")
    return valid[0]


def infer(timeline, *, last=False, previous=False):
    fields = [part.strip().partition("=") for part in re.split("[;；]", timeline)]
    if any(not sep or not key.strip() for key, sep, _ in fields):
        return None, "时间表格式应为 字段=时间，用分号分隔。"
    selected = fields[-1:] if last else [
        f for f in fields if f[0].strip().casefold() in LABELS
    ]
    corrected = []
    if not last and not previous:
        corrected = [f for f in fields if f[0].strip().casefold() in CORRECTIONS]
        # Select before parsing. An incomplete replacement invalidates the old
        # value even when the old timestamp is perfectly well formed.
        if corrected:
            selected = corrected
    if not selected:
        return None, "找不到明确的投稿截止标签。"
    try:
        times = {instant(value.strip()) for _, _, value in selected}
    except ValueError as error:
        if corrected:
            return None, "更正时间不明确，原截止已失效。" + str(error)
        return None, str(error)
    except OverflowError:
        return None, "时区换算超出日期范围。"
    if corrected:
        if len(times) != 1:
            return None, "多条投稿更正指向不同时刻，无法确定哪条生效。"
        reason = "采用明确更正的投稿截止时间。" if len(corrected) == 1 else "全部更正换算为同一时刻，采用更正值。"
        return times.pop(), reason
    if len(times) != 1:
        return None, "多个投稿截止时间换算后互相冲突。"
    reason = "只取末项。" if last else "按投稿标签筛选，排除其他阶段。"
    if len(selected) > 1:
        reason = "多个投稿时间换算后指向同一时刻。"
    return times.pop(), reason


def show(value, tz):
    return value.astimezone(tz).isoformat() if value is not None else None


def compare(timeline, tz):
    baseline, _ = infer(timeline, last=True)
    previous, _ = infer(timeline, previous=True)
    rule, reason = infer(timeline)
    return {"baseline": show(baseline, tz), "previous": show(previous, tz),
            "rule": show(rule, tz), "reason": reason}


def cases(dataset="original", *, with_labels=True):
    if dataset == "original":
        return json.loads((ROOT / "cases.json").read_text(encoding="utf-8"))
    if dataset != "revisions":
        raise ValueError("未知样例组。")
    folder = ROOT / "revisions"
    records = json.loads((folder / "schedules.json").read_text(encoding="utf-8"))
    ids = {r["id"] for r in records}
    if len(ids) != len(records):
        raise ValueError("时间表编号重复。")
    if not with_labels:
        return records
    labels = json.loads((folder / "labels.json").read_text(encoding="utf-8"))
    if ids != labels.keys():
        raise ValueError("时间表和参考答案编号不一致。")
    return [dict(r, gold=labels[r["id"]]["gold"], basis=labels[r["id"]]["basis"])
            for r in records]


def parse_answers(lines, expected):
    def unique(pairs):
        if len(pairs) != len(dict(pairs)):
            raise ValueError("同一行包含重复字段。")
        return dict(pairs)

    answers = {}
    for n, line in enumerate(lines, start=1):
        try:
            item = json.loads(line, object_pairs_hook=unique)
            if not isinstance(item, dict) or item.keys() != {"id", "answer"}:
                raise ValueError("每行必须仅含 id 和 answer。")
            key, value = item["id"], item["answer"]
            if not isinstance(key, str) or key not in expected:
                raise ValueError("未知 id。")
            if key in answers:
                raise ValueError("重复 id。")
            answers[key] = None if value is None else instant(value, require_offset=True)
        except (ValueError, OverflowError) as error:
            raise ValueError(f"答案第 {n} 行无效，{error}") from None
    if expected.keys() != answers.keys():
        raise ValueError(f"缺少 {len(expected) - len(answers)} 条答案。")
    return answers


def evaluate(label, predictions, gold):
    wrong = [k for k, expected in gold.items() if predictions[k] != expected]
    guesses = [k for k in wrong if gold[k] is None]
    print(f"{label}  完全匹配 {len(gold) - len(wrong)}/{len(gold)}  "
          f"证据不足仍给出时间 {len(guesses)}/{sum(v is None for v in gold.values())}")
    if guesses:
        print("  无依据给出时间  " + ", ".join(guesses))
    if wrong:
        print("  误判项  " + ", ".join(wrong))
    return len(wrong)


def emit(data):
    print(json.dumps(data, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--zone", default="Australia/Melbourne", help="输出使用的 IANA 时区")
    parser.add_argument("--set", dest="dataset", choices=DATASETS, default="original",
                        help="original 为原始组，revisions 为独立更正组")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--infer", metavar="TIMELINE", help="比较一条自拟时间表")
    group.add_argument("--demo", action="store_true", help="输出本地可视化数据 JSON")
    group.add_argument("--export", action="store_true", help="导出无答案的 JSONL")
    group.add_argument("--answers", choices=METHODS, help="生成示例答案 JSONL")
    group.add_argument("--score", metavar="FILE", help="评测答案 JSONL，- 表示标准输入")
    args = parser.parse_args()

    try:
        tz = zone(args.zone)
        if args.infer is not None:
            emit(compare(args.infer, tz))
            return
        records = cases(args.dataset, with_labels=not (args.export or args.answers))
        if args.export:
            for row in records:
                emit({"id": row["id"], "timeline": row["timeline"]})
            return
        if args.answers:
            for row in records:
                answer = compare(row["timeline"], UTC)[args.answers]
                emit({"id": row["id"], "answer": answer})
            return
        gold = {r["id"]: instant(r["gold"], require_offset=True) if r["gold"] is not None
                else None for r in records}
        if args.score is not None:
            if args.score == "-":
                answers = parse_answers(sys.stdin, gold)
            else:
                with open(args.score, encoding="utf-8") as stream:
                    answers = parse_answers(stream, gold)
            evaluate("外部答案", answers, gold)
            return

        rows = [
            {**r, "gold": show(gold[r["id"]], tz), **compare(r["timeline"], tz)}
            for r in records
        ]
        if args.demo:
            emit({"zone": tz.key, "dataset": args.dataset, "cases": rows})
            return
        print(f"合成样例 · {DATASETS[args.dataset]} · {tz.key} · 未知表示需要复核")
        for row in rows:
            print(f"\n{row['title']}  {row['id']}")
            print(f"  末项 {row['baseline'] or '未知'}  ·  原版 {row['previous'] or '未知'}"
                  f"  →  当前 {row['rule'] or '未知'}")
            print(f"  参考 {row['gold'] or '未知'}  {row['reason']}")
        print()
        for method, label in METHODS.items():
            answers = {row["id"]: row[method] for row in rows}
            errors = evaluate(label, answers, {r["id"]: r["gold"] for r in rows})
            if method == "rule" and errors:
                return 1
    except (OSError, UnicodeError):
        parser.error("无法读取 UTF-8 数据文件。")
    except OverflowError:
        parser.error("时区换算超出日期范围。")
    except ValueError as error:
        parser.error(str(error))


if __name__ == "__main__":
    sys.exit(main())
