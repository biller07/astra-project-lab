"""用合成时间表比较末项基线与投稿截止规则。所有计算均在本机完成。"""

import argparse
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


LABELS = {
    "投稿截止", "提交截止", "投递截止", "交稿截止",
    "submissions", "submit by", "submission deadline",
}
UTC = timezone.utc
STAMP = re.compile(
    r"(?P<wall>[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(?::[0-9]{2})?)"
    r"(?:(?P<offset>Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])|\[(?P<zone>[^]]+)\])?"
)


def zone(name):
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        raise ValueError("找不到时区，请检查 IANA 名称和本机时区库。") from None


def instant(stamp, *, require_offset=False):
    """Return UTC only when the input identifies one unique instant."""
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
        return datetime.fromisoformat(wall + suffix).astimezone(UTC)
    if require_offset or not name:
        raise ValueError("缺少明确的时区偏移量。")

    # Both folds must survive a UTC round trip. Ordinary times collapse to one.
    tz = zone(name)
    options = {clock.replace(tzinfo=tz, fold=f).astimezone(UTC) for f in (0, 1)}
    valid = {t for t in options if t.astimezone(tz).replace(tzinfo=None) == clock}
    if not valid:
        raise ValueError("当地时钟跳过了这一时刻。")
    if len(valid) > 1:
        raise ValueError("当地时钟两次经过这一时刻，需注明偏移量。")
    return valid.pop()


def infer(timeline, *, last=False):
    fields = [part.strip().partition("=") for part in re.split("[;；]", timeline)]
    if any(not sep or not key.strip() for key, sep, _ in fields):
        return None, "时间表格式应为 字段=时间，用分号分隔。"
    selected = fields[-1:] if last else [
        field for field in fields if field[0].strip().casefold() in LABELS
    ]
    if not selected:
        return None, "找不到明确的投稿截止标签。"
    try:
        times = {instant(value.strip()) for _, _, value in selected}
    except ValueError as error:
        return None, str(error)
    except OverflowError:
        return None, "时区换算超出日期范围。"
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
    rule, reason = infer(timeline)
    return {"baseline": show(baseline, tz), "rule": show(rule, tz), "reason": reason}


def cases():
    return json.loads(Path(__file__).with_name("cases.json").read_text(encoding="utf-8"))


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
          f"证据不足仍给出时间 {len(guesses)}")
    if wrong:
        print("  误判项  " + ", ".join(wrong))
    return len(wrong)


def emit(data):
    print(json.dumps(data, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--zone", default="Australia/Melbourne", help="输出使用的 IANA 时区")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--infer", metavar="TIMELINE", help="比较一条自拟时间表")
    group.add_argument("--demo", action="store_true", help="输出本地可视化数据 JSON")
    group.add_argument("--export", action="store_true", help="导出无答案的 JSONL")
    group.add_argument("--answers", choices=("baseline", "rule"), help="生成示例答案 JSONL")
    group.add_argument("--score", metavar="FILE", help="评测答案 JSONL，- 表示标准输入")
    args = parser.parse_args()

    try:
        tz = zone(args.zone)
        if args.infer is not None:
            emit(compare(args.infer, tz))
            return
        records = cases()
        if args.export:
            for row in records:
                emit({"id": row["id"], "timeline": row["timeline"]})
            return
        if args.answers:
            for row in records:
                answer, _ = infer(row["timeline"], last=args.answers == "baseline")
                emit({"id": row["id"], "answer": show(answer, UTC)})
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
            emit({"zone": tz.key, "cases": rows})
            return
        print(f"合成样例 · {tz.key} · 未知表示需要复核")
        for row in rows:
            print(f"\n{row['title']}  {row['id']}")
            print(f"  末项 {row['baseline'] or '未知'}  →  投稿规则 {row['rule'] or '未知'}")
            print(f"  参考 {row['gold'] or '未知'}  {row['reason']}")
        print()
        for label, method in (("末项基线", "baseline"), ("投稿规则", "rule")):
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
