"""Inspect synthetic clock readings using Deadline Lab's actual deadline parser."""
import argparse
import json

import deadline_lab as lab


def utc_text(moment):
    return moment.isoformat().replace("+00:00", "Z") if moment else None


def inspect(stamp):
    trials = lab.conversions(stamp)
    candidates = lab.utc_candidates(trials)
    decision, reason = lab.infer("投稿截止=" + stamp)
    expected = candidates[0] if len(candidates) == 1 else None
    if decision != expected:
        raise ValueError("投稿判定与回算证据不一致，请复核。")
    region = getattr(trials[0].assumed.tzinfo, "key", None)
    spread = abs(trials[-1].utc - trials[0].utc)
    return {
        "stamp": stamp,
        "region": region,
        "trialSecondsApart": int(spread.total_seconds()),
        "attempts": [
            {"offset": t.assumed.isoformat()[19:], "utc": utc_text(t.utc),
             "back": t.returned.isoformat(), "valid": t.valid}
            for t in trials
        ],
        "count": len(candidates),
        "candidates": [utc_text(t) for t in candidates],
        "decision": utc_text(decision),
        "reason": reason,
    }


def exercise():
    stamps = json.loads((lab.ROOT / "clock_inputs.json").read_text(encoding="utf-8"))
    return [inspect(stamp) for stamp in stamps]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inspect", metavar="STAMP", help="核对一个带地区或明确偏移的合成时刻")
    args = parser.parse_args()
    try:
        data = inspect(args.inspect) if args.inspect is not None else exercise()
    except (ValueError, OverflowError, OSError):
        parser.error("请检查日期、明确偏移或 IANA 地区名及本地时区数据。")
    print(json.dumps(data, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
