"""Synthetic notice replay regressions. No network, disk writes or clock reads."""

from contextlib import redirect_stdout
from io import BytesIO, StringIO
import json
from pathlib import Path
import unittest
from unittest.mock import Mock, patch

import build_demo
import hack_window as hw

SOURCE = hw.FIXTURES / "notices.json"
NOTICES = json.loads(SOURCE.read_text(encoding="utf-8"))
BASE = "2026-12-13T"
LOCAL = "+11:00"


def file_of(data):
    path = Mock(spec=Path)
    path.open.return_value = BytesIO(data.encode("utf-8"))
    return path


def rows(at, events=None):
    path = SOURCE if events is None else file_of(json.dumps(events))
    return {r["id"]: r for r in hw.report(at=BASE + at + LOCAL, notices=path)["rows"]}


def correction(**overrides):
    return {**NOTICES[1], "action": "correct", **overrides}


class ReplayTests(unittest.TestCase):
    def test_no_notices_and_prepublication_are_legacy(self):
        legacy = hw.report()
        self.assertEqual(hw.report(notices=SOURCE), legacy)
        self.assertEqual(hw.report(notices=file_of("[]")), legacy)
        self.assertNotIn("history", rows("12:14:59")["A01"])
        self.assertNotIn("N02", json.dumps(rows("12:29:59")))

    def test_issue_and_old_and_new_cutoff_seconds(self):
        self.assertEqual(rows("12:29:59")["A01"]["deadline"], BASE + "15:30:00" + LOCAL)
        event = rows("12:30")["A01"]
        self.assertEqual(event["history"][0]["until"], BASE + "12:30:00" + LOCAL)
        self.assertEqual(event["history"][0]["replaced_by"], ["N02"])
        self.assertEqual(event["deadline"], BASE + "17:00:00" + LOCAL)
        for t in ("15:30", "16:59:59"):
            self.assertEqual(rows(t)["A01"]["status"], "keep")
        self.assertEqual(rows("17:00")["A01"]["status"], "expired")

    def test_incomplete_registration_is_not_a_candidate(self):
        self.assertEqual(rows("12:59:59")["A02"]["status"], "keep")
        row = rows("13:00")["A02"]
        self.assertEqual(row["status"], "review")
        self.assertIsNone(row["deadline"])
        self.assertIn("时区", row["reason"])
        self.assertIsNotNone(row["source_deadline"])

    def test_submission_does_not_replace_registration(self):
        published = rows("12:15")["A01"]
        self.assertEqual(published["deadline"], published["source_deadline"])
        self.assertEqual(published["submission"], "2026-12-16T09:00:00+11:00")
        uncertain = rows("13:30")["A01"]
        self.assertIsNone(uncertain["submission"])
        self.assertEqual(uncertain["status"], "review")
        self.assertEqual(uncertain["history"][1]["replaced_by"], ["N05"])
        self.assertIsNone(uncertain["history"][2]["until"])
        fixed = rows("14:00")["A01"]
        self.assertEqual(fixed["submission"], "2026-12-17T09:00:00+11:00")
        self.assertEqual(fixed["deadline"], uncertain["deadline"])
        self.assertEqual(fixed["history"][3]["replaced_by"], ["N06"])
        self.assertEqual(fixed["status"], "keep")
        self.assertEqual(rows("17:00")["A01"]["status"], "expired")

    def test_withdrawal_invalidates_every_source_and_cannot_silently_reopen(self):
        sample = rows("13:15")
        self.assertEqual(sample["C02"]["merged_into"], "A03")
        self.assertEqual(sample["C02"]["source_deadline"], "2026-12-20")
        self.assertIsNone(sample["C02"]["deadline"])
        self.assertIsNone(sample["A03"]["deadline"])
        history = sample["A03"]["history"]
        self.assertEqual([h["id"] for h in history], ["A03", "C02", "N04"])
        self.assertTrue(all(h["replaced_by"] == ["N04"] for h in history[:2]))
        self.assertIn("撤回", sample["A03"]["reason"])
        new = correction(url=NOTICES[3]["url"], issued=BASE + "14:00" + LOCAL)
        reopened = rows("14:00", [NOTICES[3], new])["A03"]
        self.assertEqual(reopened["status"], "review")
        self.assertIsNone(reopened["deadline"])

    def test_reverse_order_and_equivalent_clocks(self):
        self.assertEqual(rows("14:00"), rows("14:00", NOTICES[::-1]))
        result = hw.report(at=BASE + "03:00Z", notices=SOURCE)
        self.assertEqual(result["rows"], list(rows("14:00").values()))

    def test_each_frame_matches_full_report(self):
        base = hw.report()
        frames = build_demo.replay(base)
        self.assertEqual(len(frames), 9)
        for frame, count in zip(frames, [3, 3, 3, 2, 1, 0, 1, 1, 0]):
            delta = {r["id"]: r for r in frame["changes"]}
            rebuilt = [delta.get(r["id"], r) for r in base["rows"]]
            self.assertEqual(rebuilt, hw.report(at=frame["now"], notices=SOURCE)["rows"])
            self.assertEqual(sum(r["status"] == "keep" for r in rebuilt), count)
            for r in rebuilt:
                if r["status"] == "keep":
                    self.assertGreater(hw.instant(r["deadline"]), hw.instant(frame["now"]))
                    self.assertFalse(any(h.get("problem") and not h["until"]
                                         for h in r.get("history", [])))

    def test_cli_and_engine_agree(self):
        stream = StringIO()
        at = BASE + "13:30" + LOCAL
        with patch("sys.argv", ["hack_window.py", "--notices", str(SOURCE),
                                "--at", at, "--demo"]), redirect_stdout(stream):
            hw.main()
        self.assertEqual(json.loads(stream.getvalue()), hw.report(at=at, notices=SOURCE))
        self.assertNotIn("https://", stream.getvalue())


class NoticeGuardTests(unittest.TestCase):
    def test_incomplete_values_replace_old_date(self):
        for time in (None, "", "2026-12-14", "2026-12-14T09:00", "2026-12-14T09:00-00:00",
                     "2026-12-14T09:00+08:61", "2026-02-29T09:00Z", "2026-12-14T24:00Z",
                     "9999-12-31T23:59Z", "2026-12-14T09:00[Asia/Tokyo]"):
            with self.subTest(time=time):
                r = rows("13:00", [correction(deadline=time)])["A01"]
                self.assertIsNone(r["deadline"])
                self.assertEqual(r["status"], "review")
                self.assertEqual(r["history"][0]["replaced_by"], ["N02"])

    def test_same_utc_batch_conflicts_and_equivalence(self):
        second = correction(id="N88", issued=BASE + "01:30Z", deadline=BASE + "17:00" + LOCAL)
        first = correction()
        good = rows("13:00", [second, first])["A01"]
        self.assertEqual(good["status"], "keep")
        self.assertEqual(good["history"][0]["replaced_by"], ["N02", "N88"])
        for override in (dict(deadline=BASE + "06:01Z"), dict(action="extend"), dict(deadline=None)):
            notices = [first, {**second, **override}]
            conflict = rows("13:00", notices)["A01"]
            self.assertEqual(conflict, rows("13:00", notices[::-1])["A01"])
            self.assertIsNone(conflict["deadline"])
            self.assertEqual(conflict["status"], "review")

    def test_extension_must_be_later_and_before_close(self):
        for changes in (dict(deadline=BASE + "04:29Z"), dict(deadline=BASE + "04:30Z"),
                        dict(issued=BASE + "04:30Z"), dict(deadline=None)):
            r = rows("16:00", [{**NOTICES[1], **changes}])["A01"]
            self.assertIsNone(r["deadline"])
            self.assertEqual(r["status"], "review")
        earlier = correction(deadline=BASE + "01:20Z")
        self.assertEqual(rows("12:30", [earlier])["A01"]["status"], "expired")

    def test_submission_withdrawal_never_moves_registration(self):
        events = [NOTICES[0], correction(stage="submission", action="withdraw", deadline=None)]
        event = rows("13:00", events)["A01"]
        self.assertEqual(event["deadline"], BASE + "15:30:00" + LOCAL)
        self.assertIsNone(event["submission"])
        self.assertEqual(event["status"], "review")
        self.assertIsNone(event["history"][0]["until"])

    def test_unresolved_or_inverted_stages_never_promoted(self):
        for when in (BASE + "03:00Z", BASE + "01:15Z"):
            event = rows("13:00", [correction(stage="submission", deadline=when)])["A01"]
            self.assertEqual(event["status"], "review")
        for key, slug in [("B01", "island"), ("B03", "silent"), ("B04", "beacon")]:
            notice = correction(stage="submission", url="https://events.example/" + slug)
            event = rows("13:00", [notice])[key]
            self.assertEqual(event["status"], "review")
            self.assertIsNone(event["deadline"])

    def test_invalid_or_unmatched_notices_fail_closed(self):
        for values in (dict(id="A01"), dict(url="https://events.example/tides?edition=2"),
                       dict(url="https://events.example/radio"), dict(issued=BASE + "12:00"),
                       dict(issued=BASE + "12:00-00:00"), dict(action="withdraw"),
                       dict(action="other"), dict(stage="judging"), dict(deadline=42),
                       dict(deadline=[]), dict(extra="unexpected")):
            with self.subTest(values=values), self.assertRaises(ValueError):
                rows("13:00", [correction(**values)])
        with self.assertRaises(ValueError):
            rows("13:00", [correction(), correction()])
        with self.assertRaises(ValueError):
            hw.read_notices(file_of('[{"id":"N01","id":"N02"}]'))


if __name__ == "__main__":
    unittest.main()
