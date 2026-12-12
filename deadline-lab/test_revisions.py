"""Integrity, no-label inference and end-to-end scoring of the separate suite."""
import hashlib
import json
import unittest
from unittest.mock import patch

import deadline_lab as lab
from test_deadline_lab import run_cli


class RevisionSuiteTests(unittest.TestCase):
    def test_frozen_files(self):
        pins = {
            "cases.json": "f858692c333ecc96911872dcfa89f7cf8de20e29db1ebfe39b015c7c58f8e7b7",
            "revisions/schedules.json": "928f8c4e8e94e2f6e382bc029c61788f1a4d2f65b492b8013f8de91cd4500e52",
            "revisions/labels.json": "d00a31a0cdecccec925b69c1dff5bd166c6b357ccba8388d4b3ed3965df4f0c9",
        }
        for name, digest in pins.items():
            content = (lab.ROOT / name).read_bytes().replace(b"\r\n", b"\n")
            self.assertEqual(hashlib.sha256(content).hexdigest(), digest, name)
        original = {x["id"] for x in lab.cases()}
        revised = {x["id"] for x in lab.cases("revisions")}
        self.assertEqual(len(original | revised), 32)

    def test_previous_mode_recreates_pre_change_cli_capture(self):
        # SHA-256 of the actual v0.1.0 --infer --zone UTC run, including reasons.
        captured = {}
        for item in lab.cases("revisions", with_labels=False):
            stamp, reason = lab.infer(item["timeline"], previous=True)
            last, _ = lab.infer(item["timeline"], last=True)
            captured[item["id"]] = {
                "baseline": lab.show(last, lab.UTC),
                "rule": lab.show(stamp, lab.UTC),
                "reason": reason,
            }
        data = json.dumps(captured, indent=2, ensure_ascii=False) + "\n"
        self.assertEqual(hashlib.sha256(data.encode()).hexdigest(),
                         "7f11b883a9f145ced8262609756af33414b7ef0879d04e7adb65125b8c6fb4a4")

    def test_inference_and_export_need_no_labels(self):
        schedules = lab.cases("revisions", with_labels=False)
        self.assertTrue(all(set(r) == {"id", "title", "timeline"} for r in schedules))
        text = json.dumps(schedules)
        for flags in [("--export",), ("--answers", "previous"), ("--answers", "rule")]:
            with patch("pathlib.Path.read_text", autospec=True, side_effect=[text]) as read:
                code, body, err = run_cli("--set", "revisions", *flags)
                self.assertEqual((code, err), (0, ""))
                self.assertEqual(read.call_args.args[0].name, "schedules.json")
            fields = {"id", "timeline" if flags[0] == "--export" else "answer"}
            rows = [json.loads(line) for line in body.splitlines()]
            self.assertEqual(len(rows), 16)
            self.assertTrue(all(set(row) == fields for row in rows))

    def test_three_scores_and_false_assertions(self):
        for method, correct, wrong in [("baseline", 6, 5), ("previous", 9, 2), ("rule", 16, 0)]:
            with self.subTest(method=method):
                code, answers, _ = run_cli("--set", "revisions", "--answers", method)
                self.assertEqual(code, 0)
                code, report, err = run_cli("--set", "revisions", "--score", "-", stdin=answers)
                self.assertEqual((code, err), (0, ""))
                self.assertIn(f"完全匹配 {correct}/16", report)
                self.assertIn(f"证据不足仍给出时间 {wrong}/6", report)
                if method == "previous":
                    self.assertIn("无依据给出时间  fix-no-zone, rival-fixes\n", report)
                self.assertEqual(run_cli("--score", "-", stdin=answers)[0], 2)

    def test_no_regressions_or_swapped_days(self):
        code, body, err = run_cli("--set", "revisions", "--demo", "--zone", "UTC")
        self.assertEqual((code, err), (0, ""))
        rows = {r["id"]: r for r in json.loads(body)["cases"]}
        self.assertEqual(len(rows), 16)
        self.assertEqual(rows["leap-shift"]["rule"], "2028-02-29T22:00:00+00:00")
        self.assertEqual(rows["year-turn"]["rule"], "2028-01-01T01:40:00+00:00")
        self.assertEqual(rows["valley-fix"]["rule"], "2027-09-26T22:20:00+00:00")
        for item in rows.values():
            self.assertTrue(item["basis"])
            self.assertEqual(item["rule"], item["gold"], item["id"])


if __name__ == "__main__":
    unittest.main()
