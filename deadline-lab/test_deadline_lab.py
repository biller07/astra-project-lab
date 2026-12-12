"""Offline regression tests. All timelines and answers are synthetic."""

import io
import json
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from unittest.mock import patch

import deadline_lab as lab


def run_cli(*args, stdin=""):
    out, err = io.StringIO(), io.StringIO()
    with patch.object(sys, "argv", ["deadline_lab.py", *args]), \
            patch.object(sys, "stdin", io.StringIO(stdin)), \
            redirect_stdout(out), redirect_stderr(err):
        try:
            code = lab.main() or 0
        except SystemExit as error:
            code = error.code
    return code, out.getvalue(), err.getvalue()


class TimeTests(unittest.TestCase):
    def test_deadline_selection_is_order_independent(self):
        fields = ["报名截止=2026-04-01T12:00Z", " Submit BY = 2026-04-02T10:30Z ",
                  "评审=2026-04-05T12:00Z"]
        for seq in (fields, fields[::-1]):
            value, _ = lab.infer("；".join(seq))
            self.assertEqual(value, lab.instant("2026-04-02T10:30Z"))

    def test_submission_labels_with_later_review(self):
        for label in ("投递截止", "交稿截止"):
            text = f"{label}=2026-12-18T13:30+08:00; 评审开始=2026-12-19T12:30Z"
            with self.subTest(label=label):
                self.assertEqual(lab.infer(text)[0], lab.instant("2026-12-18T05:30Z"))

    def test_unsupported_or_incomplete_input_abstains(self):
        for field in ("deadline=2026-08-03T08:00Z", "投稿截止", "投稿截止=",
                      "提交截止=2026-08-03", "投稿截止=2026-08-03T08:00",
                      "submit by=2026-08-03T08:00[Unknown/Zone]",
                      "投稿截止=2026-08-03T08:00+08:66", "投稿截止=2026-02-29T10:00Z"):
            with self.subTest(field=field):
                self.assertIsNone(lab.infer(field)[0])

    def test_conflict_and_partial_data_do_not_override(self):
        field = "投稿截止=2026-06-10T07:30:00Z; "
        for tail in ("submissions=2026-06-10T07:30:01Z", "submit by=2026-06-10T07:30"):
            self.assertIsNone(lab.infer(field + tail)[0])

    def test_duplicate_instants_across_year_boundary(self):
        dt, _ = lab.infer("提交截止=2026-12-31T20:00Z; submit by=2027-01-01T01:30+05:30")
        self.assertEqual(lab.show(dt, lab.zone("Australia/Melbourne")),
                         "2027-01-01T07:00:00+11:00")

    def test_clock_change_boundaries(self):
        for local, utc in (("2026-04-05T01:59", "2026-04-04T14:59Z"),
                           ("2026-04-05T03:00", "2026-04-04T17:00Z"),
                           ("2026-10-04T01:59", "2026-10-03T15:59Z"),
                           ("2026-10-04T03:00", "2026-10-03T16:00Z")):
            with self.subTest(local=local):
                self.assertEqual(lab.instant(local + "[Australia/Melbourne]"), lab.instant(utc))
        with self.assertRaisesRegex(ValueError, "两次"):
            lab.instant("2026-04-05T02:00[Australia/Melbourne]")
        with self.assertRaisesRegex(ValueError, "跳过"):
            lab.instant("2026-10-04T02:59[Australia/Melbourne]")

    def test_distinguish_two_offsets_of_same_clock_time(self):
        early = lab.instant("2026-04-05T02:30+11:00")
        late = lab.instant("2026-04-05T02:30+10:00")
        self.assertEqual((late - early).total_seconds(), 3600)


class CliTests(unittest.TestCase):
    def test_demo_matches_frozen_cases(self):
        code, output, err = run_cli("--demo", "--zone", "UTC")
        self.assertEqual((code, err), (0, ""))
        data = json.loads(output)
        self.assertEqual(data["zone"], "UTC")
        expected = {r["id"]: r["gold"] for r in lab.cases()}
        self.assertEqual(len(expected), 16)
        for row in data["cases"]:
            gold = expected.pop(row["id"])
            self.assertEqual(row["gold"], gold.replace("Z", "+00:00") if gold else None)
            self.assertEqual(row["rule"], row["gold"])
            self.assertTrue(row["reason"])
        self.assertFalse(expected)

    def test_export_hides_reference_and_title(self):
        code, output, _ = run_cli("--export")
        self.assertEqual(code, 0)
        self.assertEqual([json.loads(line) for line in output.splitlines()],
                         [{"id": r["id"], "timeline": r["timeline"]} for r in lab.cases()])

    def test_offline_score_reproduces_report(self):
        for method, exact, guessed in (("baseline", 6, 6), ("rule", 16, 0)):
            code, answers, _ = run_cli("--answers", method)
            self.assertEqual(code, 0)
            code, report, err = run_cli("--score", "-", stdin=answers)
            self.assertEqual((code, err), (0, ""))
            self.assertIn(f"完全匹配 {exact}/16", report)
            self.assertIn(f"证据不足仍给出时间 {guessed}", report)

    def test_external_offset_compared_by_instant(self):
        answers = lab.parse_answers(['{"id":"x","answer":"2026-11-17T16:30+05:30"}'],
                                    {"x": None})
        self.assertEqual(answers["x"], lab.instant("2026-11-17T11:00Z"))

    def test_malformed_answers_rejected(self):
        good = '{"id":"x","answer":null}'
        for lines in ([], [good, good], ['{"id":"extra","answer":null}'], ["{}"], ["?"],
                      ['{"id":"x","answer":false}'], ['{"id":"x","answer":null,"answer":null}'],
                      ['{"id":"x","answer":"2026-09-19T10:30"}'],
                      ['{"id":"x","answer":"2026-09-19T10:30[Australia/Melbourne]"}']):
            with self.subTest(lines=lines), self.assertRaises(ValueError):
                lab.parse_answers(lines, {"x": None})

    def test_custom_inference_and_unknown_zone(self):
        code, output, _ = run_cli("--zone", "UTC", "--infer",
                                  "提交截止=2026-09-02T12:30+08:00; 评审=2026-10-01T12:00Z")
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(output)["rule"], "2026-09-02T04:30:00+00:00")
        code, _, err = run_cli("--zone", "Unknown/Zone")
        self.assertEqual(code, 2)
        self.assertIn("时区", err)


if __name__ == "__main__":
    unittest.main()
