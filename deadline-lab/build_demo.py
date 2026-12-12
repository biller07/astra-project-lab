"""Rebuild the local browser fixture, or verify it against the CLI report."""

import argparse
import json
from pathlib import Path
import subprocess
import sys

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
    target = ROOT / "report.js"
    if args.check:
        if not target.exists() or target.read_text(encoding="utf-8") != expected:
            sys.exit("Report is stale. Run python3 -B build_demo.py")
        print("OK · report.js matches the offline CLI")
    else:
        target.write_text(expected, encoding="utf-8")
        print("Built report.js")


if __name__ == "__main__":
    main()
