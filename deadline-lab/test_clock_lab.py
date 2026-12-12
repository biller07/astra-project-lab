"""Independent UTC targets and regression tests for the unscored practice."""
import json
import subprocess
import sys
import unittest
from unittest.mock import patch

import clock_lab as practice
import deadline_lab as lab


EXPECTED = [
    [],
    ["2026-04-04T15:25:00Z", "2026-04-04T16:25:00Z"],
    ["2026-04-04T15:25:00Z"],
    ["2026-04-04T16:25:00Z"],
    ["2026-10-03T16:25:00Z"],
    ["2026-04-04T14:45:00Z", "2026-04-04T15:15:00Z"],
    [],
    ["2026-10-03T15:30:00Z"],
]


class PracticeTests(unittest.TestCase):
    def test_all_eight_against_utc_targets(self):
        rows = practice.exercise()
        self.assertEqual(len(rows), len(EXPECTED))
        for row, targets in zip(rows, EXPECTED):
            with self.subTest(stamp=row["stamp"]):
                self.assertEqual(row["candidates"], targets)
                self.assertEqual(row["count"], len(targets))
                self.assertEqual(row["decision"], targets[0] if len(targets) == 1 else None)
                self.assertEqual(row["candidates"], sorted({
                    t["utc"] for t in row["attempts"] if t["valid"]
                }))

    def test_gaps_show_rejected_attempts_only(self):
        for row, clocks in [(practice.exercise()[0], ["03:25", "01:25"]),
                            (practice.exercise()[6], ["02:45", "01:45"])]:
            self.assertFalse(any(t["valid"] for t in row["attempts"]))
            self.assertEqual([t["back"][11:16] for t in row["attempts"]], clocks)
            self.assertIn("跳过", row["reason"])
            self.assertIsNone(row["decision"])

    def test_folds_must_not_choose_first_or_last(self):
        for i, delta in [(1, 3600), (5, 1800)]:
            row = practice.exercise()[i]
            trials = lab.conversions(row["stamp"])
            self.assertTrue(all(t.valid for t in trials))
            self.assertEqual(lab.utc_candidates(trials), lab.utc_candidates(reversed(trials)))
            self.assertEqual((trials[1].utc - trials[0].utc).total_seconds(), delta)
            self.assertIsNone(row["decision"])
            self.assertIn("两次", row["reason"])

    def test_each_offset_selects_just_one_of_two(self):
        _, pair, early, late, *_ = practice.exercise()
        self.assertEqual(pair["candidates"], [early["decision"], late["decision"]])
        for row in (early, late):
            self.assertIsNone(row["region"])
            self.assertEqual(len(row["attempts"]), 1)
        fixed = practice.inspect("2026-10-04T02:25+10:00")
        self.assertEqual(fixed["decision"], "2026-10-03T16:25:00Z")
        self.assertIsNone(fixed["region"])

    def test_normal_time_deduplicates_valid_attempts(self):
        for i in [4, 7]:
            row = practice.exercise()[i]
            self.assertEqual(len(row["attempts"]), 2)
            self.assertTrue(all(t["valid"] for t in row["attempts"]))
            self.assertEqual(row["attempts"][0], row["attempts"][1])
            self.assertEqual(row["count"], 1)

    def test_measured_clock_changes_are_not_assumed_to_be_one_hour(self):
        self.assertEqual([r["trialSecondsApart"] for r in practice.exercise()],
                         [3600, 3600, 0, 0, 0, 1800, 1800, 0])

    def test_end_of_day_outside_declared_range_is_never_rolled_forward(self):
        for suffix in ("[Australia/Melbourne]", "+10:00", "Z"):
            stamp = "2026-10-04T24:00" + suffix
            self.assertIsNone(lab.infer("投稿截止=" + stamp)[0])
            with self.assertRaises(ValueError):
                practice.inspect(stamp)

    def test_lord_howe_boundaries_retain_seconds(self):
        for wall, count in [("04-05T01:29:59", 1), ("04-05T01:30:00", 2),
                            ("04-05T01:59:59", 2), ("04-05T02:00:00", 1),
                            ("10-04T01:59:59", 1), ("10-04T02:00:00", 0),
                            ("10-04T02:29:59", 0), ("10-04T02:30:00", 1)]:
            with self.subTest(wall=wall):
                row = practice.inspect("2026-" + wall + "[Australia/Lord_Howe]")
                self.assertEqual(row["count"], count)
                self.assertEqual(row["decision"] is not None, count == 1)
                for utc in row["candidates"]:
                    self.assertEqual(utc[-3:-1], wall[-2:])

    def test_ambiguous_corrections_do_not_recover_the_old_deadline(self):
        for row in practice.exercise():
            if row["count"] == 1:
                continue
            text = "投稿截止=2026-01-10T10:00Z; 投稿截止更正为=" + row["stamp"]
            value, reason = lab.infer(text)
            self.assertIsNone(value)
            self.assertIn("原截止已失效", reason)

    def test_missing_context_is_not_zero_valid_trials(self):
        for stamp in ("2026-10-04T02:25", "2026-02-30T12:00Z",
                      "2026-10-04T02:25[Unknown/Zone]", "2026-10-04T02:25+10:65"):
            with self.subTest(stamp=stamp), self.assertRaises(ValueError):
                practice.inspect(stamp)
        with self.assertRaises(ValueError):
            lab.instant("2026-10-04T03:25[Australia/Melbourne]", require_offset=True)

    def test_exercise_independent_and_shares_real_inference(self):
        with patch.object(lab, "cases", side_effect=AssertionError), \
                patch.object(lab, "infer", wraps=lab.infer) as infer:
            rows = practice.exercise()
            self.assertEqual(infer.call_count, len(rows))
        self.assertEqual(set(lab.DATASETS), {"original", "revisions"})
        fixed = [r["timeline"] for dataset in lab.DATASETS for r in lab.cases(dataset)]
        for row in rows:
            self.assertNotIn("gold", row)
            self.assertFalse(any(row["stamp"] in text for text in fixed))

    def test_cli_and_browser_evidence_agree(self):
        result = subprocess.check_output([sys.executable, "-B", "clock_lab.py"], cwd=lab.ROOT)
        script = (lab.ROOT / "clock-data.js").read_text(encoding="utf-8")
        exported = json.loads(script.split("const CLOCKS = ", 1)[1].rstrip(";\n"))
        self.assertEqual(exported, json.loads(result))
        stamp = "2026-04-05T02:25[Australia/Melbourne]"
        single = subprocess.check_output([sys.executable, "-B", "clock_lab.py", "--inspect", stamp],
                                         cwd=lab.ROOT)
        self.assertEqual(json.loads(single), exported[1])


if __name__ == "__main__":
    unittest.main()
