"""Rebuild the local browser fixture, or verify it against the offline reports."""

import argparse
import json
from pathlib import Path
import sys

import hack_window as hw

ROOT = Path(__file__).resolve().parent


def replay(base):
    """Only export rows differing from the original snapshot at each checkpoint."""
    path = hw.FIXTURES / "notices.json"
    original = {row["id"]: row for row in base["rows"]}
    frames = [dict(now=base["now"], label="原始订阅", focus="A01", changes=[])]
    checkpoints = []

    def push(report, label, focus):
        changes = [r for r in report["rows"] if r != original[r["id"]]]
        frames.append(dict(now=report["now"], label=label, focus=focus, changes=changes))

    # Captions describe these six synthetic notices. Times and decisions come
    # from the same engine as --notices, including both cutoff boundaries.
    captions = {"N01": "公布交稿", "N02": "报名延期", "N03": "报名缺时区",
                "N04": "撤回报名", "N05": "交稿缺时区", "N06": "补齐时区"}
    for notice in hw.read_notices(path):
        report = hw.report(at=hw.local(notice["time"]), notices=path)
        row = next(r for r in report["rows"]
                   if any(h["id"] == notice["id"] for h in r.get("history", [])))
        push(report, captions[notice["id"]], row["id"])
        if notice["id"] == "N02":
            checkpoints = [(row["source_deadline"], "原截止点", row["id"]),
                           (row["deadline"], "新截止点", row["id"])]
    for at, label, focus in checkpoints:
        push(hw.report(at=at, notices=path), label, focus)
    return sorted(frames, key=lambda f: hw.instant(f["now"]))


def edition_demo():
    """Independent counterfactuals. Never splice these rows into the nine checkpoints."""
    root = hw.FIXTURES / "editions"
    notices = root / "notices.json"
    first, second = hw.read_notices(notices)
    return [hw.report(root, hw.local(n["time"]), path) for n, path in (
        (first, notices), (first, root / "unscoped.json"), (second, notices)
    )]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify without writing")
    args = parser.parse_args()
    base = hw.report()
    payload = json.dumps(base, ensure_ascii=False, indent=2)
    frames = json.dumps(replay(base), ensure_ascii=False, separators=(",", ":"))
    editions = json.dumps(edition_demo(), ensure_ascii=False, separators=(",", ":"))
    expected = ("// Derived from synthetic fixtures by build_demo.py.\nconst DATA = " + payload
                + ";\nconst REPLAY = " + frames + ";\nconst EDITIONS = " + editions + ";\n")
    target = ROOT / "report.js"
    if args.check:
        if not target.exists() or target.read_text(encoding="utf-8") != expected:
            sys.exit("Report is stale. Run python3 -B build_demo.py")
        print("OK · report.js matches the offline CLI, notice timeline and edition comparison")
    else:
        target.write_text(expected, encoding="utf-8")
        print("Built report.js")


if __name__ == "__main__":
    main()
