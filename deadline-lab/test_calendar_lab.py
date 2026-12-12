"""Offline gate regressions. These inputs never enter either scored benchmark."""
import json
import subprocess
import sys
import unittest
from unittest.mock import patch

import calendar_lab as exercise
import deadline_lab as lab


class CalendarTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = {r["id"]: r for r in exercise.exercise()["cases"]}

    def test_eligible_sets_and_clock_boundary(self):
        for i, expected in enumerate([{"early", "late", "normal", "new"}, {"late", "normal"}]):
            allowed = {key for key, row in self.rows.items() if row["checks"][i]["code"] == "ready"}
            self.assertEqual(allowed, expected)
        early = self.rows["early"]
        self.assertEqual(early["decision"], exercise.CHECKPOINTS[1])
        self.assertEqual(early["checks"][1]["code"], "closed")
        self.assertEqual(self.rows["closed"]["checks"][0]["code"], "closed")

    def test_same_wall_two_instants_and_no_automatic_choice(self):
        repeat = self.rows["repeat"]
        self.assertEqual(repeat["count"], 2)
        self.assertEqual(repeat["candidates"], ["2027-04-03T15:25:00Z","2027-04-03T16:25:00Z"])
        self.assertEqual(repeat["candidates"], [self.rows[k]["decision"] for k in ("early","late")])
        self.assertIsNone(repeat["decision"])
        self.assertTrue(all(c["code"] == "ambiguous" for c in repeat["checks"]))
        self.assertNotEqual(self.rows["early"]["uid"], self.rows["late"]["uid"])

    def test_missing_is_not_zero_and_normal_is_unique(self):
        for key, count, state in [("floating",None,"incomplete"),("gap",0,"gap"),("normal",1,"ready")]:
            self.assertEqual(self.rows[key]["count"], count)
            self.assertEqual(self.rows[key]["checks"][0]["code"], state)
        self.assertEqual(self.rows["normal"]["decision"], "2027-10-02T16:25:00Z")
        self.assertIn("时区", self.rows["floating"]["checks"][0]["reason"])

    def test_future_but_withdrawn_or_superseded_never_exported(self):
        for key, state in (("withdrawn","withdrawn"),("old","superseded")):
            row = self.rows[key]
            self.assertEqual(row["count"], 1)
            self.assertGreater(row["decision"], exercise.CHECKPOINTS[0])
            self.assertEqual(row["checks"][0]["code"], state)
        self.assertEqual(self.rows["old"]["supersededBy"], "new")
        self.assertEqual(self.rows["new"]["decision"], "2026-12-31T23:05:09Z")

    def test_incomplete_replacement_cannot_resurrect_old_date(self):
        rows = [{"id":"first", "stamp":"2028-01-04T01:01Z", "title":"先前版本"},
                {"id":"second", "stamp":"2028-01-06T01:01", "title":"更正版本", "replaces":"first"}]
        for values in [rows, rows[::-1]]:
            states = {r["id"]:r["checks"][0]["code"] for r in exercise.prepare(values)["cases"]}
            self.assertEqual(states, {"first":"superseded", "second":"incomplete"})

    def test_unknown_or_ambiguous_notice_relationship_rejected(self):
        row = {"id":"first", "stamp":"2028-01-04T01:01Z", "title":"合成"}
        second = dict(row,id="second",replaces="first")
        for values in [[row,row], [second], [dict(row,replaces="first")],
                       [row,second,dict(second,id="third")], [row,second,dict(row,id="third",replaces="second")],
                       [dict(row,withdrawn=1)], [dict(row,id="../invalid")], [dict(row,extra=True)]]:
            with self.assertRaises(ValueError):
                exercise.prepare(values)

    def test_disagreement_between_candidates_and_result_is_blocked(self):
        original = self.rows["early"]
        for patch_values in [dict(candidates=[]),dict(decision=None),dict(candidates=["2029-05-03T00:00:00Z"])]:
            self.assertEqual(exercise.gate({**original,**patch_values},exercise.CHECKPOINTS[0])[0],"mismatch")

    def test_independent_inputs_and_real_parser(self):
        with patch.object(lab,"cases",side_effect=AssertionError), patch.object(lab,"infer",wraps=lab.infer) as infer:
            self.assertEqual(len(exercise.exercise()["cases"]),10)
            self.assertEqual(infer.call_count,10)
        self.assertEqual(set(lab.DATASETS),{"original","revisions"})

    def test_data_matches_cli_and_has_no_embedded_exports(self):
        encoded = (lab.ROOT / "calendar-data.js").read_text(encoding="utf-8")
        self.assertNotIn("BEGIN:VCALENDAR",encoded)
        actual = json.loads(subprocess.check_output([sys.executable,"-B","calendar_lab.py"],cwd=lab.ROOT))
        self.assertEqual(actual,json.loads(encoded.split("const CALENDAR = ",1)[1].rstrip(";\n")))


if __name__ == "__main__":
    unittest.main()
