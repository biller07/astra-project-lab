"""Offline experiment: distinguish the submission date from unrelated event dates.

Input format is deliberately a compact event timeline, not free-form web text.
Use --export for unlabelled JSONL. --score expects JSONL {id, answer}
where answer is an ISO 8601 timestamp with an explicit UTC offset or null.
"""
import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

MEL = ZoneInfo("Australia/Melbourne")

# Four rephrasings of official schedules, followed by invented stress cases.
# The UTC gold labels are kept separately from the prompts sent to an evaluator.
CASES = [
    ("sentry", "opens=2026-12-09T09:00-08:00; deadline=2026-12-27T23:59-08:00; results=2027-01-07", "2026-12-28T07:59Z"),
    ("diagrid", "last challenge=2026-12-23; submissions=2027-01-03T23:59+01:00; results=2027-01-13", "2027-01-03T22:59Z"),
    ("cosmo", "start=2026-12-19T10:00-06:00; submit by=2027-01-18T16:00-06:00; winners=2027-01-23T10:00-06:00", "2027-01-18T22:00Z"),
    ("twilio", "start=2026-12-01T09:00-08:00; registration=2027-01-25T17:00-08:00; submissions=2027-01-25T17:00-08:00; results=2027-02-19T14:00-08:00", "2027-01-26T01:00Z"),
    ("fx01", "报名=2026-12-01T09:00+08:00; 投稿截止=2026-12-20T00:00+08:00; 终评=2026-12-31T10:00+08:00", "2026-12-19T16:00Z"),
    ("fx02", "registration=2026-12-10T19:30Z; winners=2026-12-25T23:59Z", None),
    ("fx03", "submissions=2026-12-31", None),
    ("fx04", "submissions=2026-12-31T17:00", None),
    ("fx05", "submissions=2027-02-29T20:00+11:00", None),
    ("fx06", "deadline=2027-01-01T00:00Z; submit by=2027-01-02T00:00Z", None),
    ("fx07", "deadline=2027-01-01T00:00Z; submit by=2027-01-01T11:00+11:00", "2027-01-01T00:00Z"),
    ("fx08", "deadline=2027-04-03T16:30Z; workshop=2027-03-05T12:00Z", "2027-04-03T16:30Z"),
    ("fx09", "截止报名=2027-01-01T00:00+08:00; 终评=2027-01-15T00:00+08:00", None),
    ("fx10", "deadline=2027-01-01T05:30+05:30", "2027-01-01T00:00Z"),
    ("fx11", "submissions=2026-12-22T23:59Z; deadline=TBC", None),
    ("fx12", "submissions=2026-10-20T01:00+08:00; review=2026-12-15T12:00+08:00", "2026-10-19T17:00Z"),
]
LABELS = {"submissions", "submit by", "deadline", "投稿截止"}


def iso(value):
    if value is None:
        return None
    if not isinstance(value, str):
        raise ValueError("Expected a timestamp string or null")
    instant = datetime.fromisoformat(value.removesuffix("Z") + ("+00:00" if value.endswith("Z") else ""))
    if instant.tzinfo is None:
        raise ValueError("Missing UTC offset")
    return instant.astimezone(timezone.utc)


def infer(timeline, last=False):
    fields = [item.strip().split("=", 1) for item in timeline.split(";")]
    selected = fields[-1:] if last else [f for f in fields if f[0] in LABELS]
    try:
        stamps = {iso(value) for _, value in selected}
    except ValueError:
        return None
    return stamps.pop() if len(stamps) == 1 else None


def evaluate(label, answers):
    ids = {key for key, _, _ in CASES}
    if ids != answers.keys():
        raise ValueError("Unexpected or missing IDs: " + ", ".join(sorted(ids ^ answers.keys())))
    mismatches, false_certainty = [], []
    for key, _, gold in CASES:
        if iso(gold) != answers[key]:
            mismatches.append(key)
            if gold is None:
                false_certainty.append(key)
    print(f"{label}    exact {len(ids) - len(mismatches)}/{len(ids)}    wrong {mismatches}    guessed when unknown {false_certainty}")
    return len(mismatches)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    arg = p.add_mutually_exclusive_group()
    arg.add_argument("--export", action="store_true")
    arg.add_argument("--score", type=Path)
    args = p.parse_args()
    if args.export:
        for key, text, _ in CASES:
            print(json.dumps({"id": key, "timeline": text}, ensure_ascii=False))
        return
    if args.score:
        recorded = {}
        for line in args.score.read_text(encoding="utf-8").splitlines():
            item = json.loads(line)
            if item["id"] in recorded:
                raise ValueError("duplicate id")
            recorded[item["id"]] = iso(item["answer"])
        evaluate("external", recorded)
        return
    for key, _, stamp in CASES[:4]:
        print(key, iso(stamp).astimezone(MEL).isoformat(timespec="minutes"))
    evaluate("last field", {k: infer(t, last=True) for k, t, _ in CASES})
    if evaluate("label rule", {k: infer(t) for k, t, _ in CASES}):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
