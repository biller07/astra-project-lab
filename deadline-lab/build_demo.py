"""Rebuild the local browser fixture, or verify it against the CLI report."""

import argparse
import json
from pathlib import Path
import subprocess
import sys

import clock_lab
import calendar_lab

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify without writing")
    args = parser.parse_args()
    reports = {}
    for name in ("original", "revisions"):
        result = subprocess.check_output(
            [sys.executable, "-B", "deadline_lab.py", "--set", name, "--demo"],
            cwd=ROOT, encoding="utf-8"
        )
        reports[name] = json.loads(result)
    payload = json.dumps(reports, ensure_ascii=False, indent=2)
    expected = "// Derived from synthetic fixtures by build_demo.py.\nconst DATA = " + payload + ";\n"
    clocks = json.dumps(clock_lab.exercise(), ensure_ascii=False, indent=2)
    exports = json.dumps(calendar_lab.exercise(), ensure_ascii=False, indent=2)
    outputs = {"report.js": expected,
               "calendar-data.js": "// Synthetic evidence only. No ICS files.\nconst CALENDAR = " + exports + ";\n",
               "clock-data.js": "// Separate practice, no benchmark scores.\nconst CLOCKS = " + clocks + ";\n"}
    for name, content in outputs.items():
        target = ROOT / name
        if args.check:
            if not target.exists() or target.read_text(encoding="utf-8") != content:
                sys.exit(f"{name} is stale. Run python3 -B build_demo.py")
            print(f"OK · {name} matches the offline CLI")
        elif not target.exists() or target.read_text(encoding="utf-8") != content:
            target.write_text(content, encoding="utf-8")
            print("Built " + name)


if __name__ == "__main__":
    main()
