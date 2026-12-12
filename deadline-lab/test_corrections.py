"""Synthetic timelines for explicit corrections to submission deadlines."""

import unittest
from itertools import permutations

from deadline_lab import infer, instant


class CorrectionTests(unittest.TestCase):
    def test_earlier_correction_wins_in_every_field_order(self):
        fields = (
            "投稿截止=2026-12-26T15:00Z",
            "更正后的投稿截止=2026-12-23T00:15+08:00",
            "评审=2026-12-31T13:00Z",
        )
        for order in permutations(fields):
            with self.subTest(order=order):
                actual, _ = infer("; ".join(order))
                self.assertEqual(actual, instant("2026-12-22T16:15Z"))

    def test_equivalent_corrections_work_alone_and_together(self):
        original = "submission deadline=2025-12-29T09:00Z"
        changes = (
            "修订后的提交截止=2026-01-01T08:30+11:00",
            "投稿截止更正为=2025-12-31T16:30-05:00",
            "提交截止修订为=2025-12-31T21:30Z",
            "corrected submit by=2026-01-01T03:00+05:30",
            "revised submissions=2025-12-31T22:30+01:00",
        )
        for change in (*changes, "; ".join(changes)):
            with self.subTest(change=change):
                actual, _ = infer(f"{change}; {original}")
                self.assertEqual(actual, instant("2025-12-31T21:30Z"))

    def test_other_stages_and_partial_labels_cannot_override(self):
        unrelated = "; ".join((
            "更正后的报名截止=2026-09-01T12:00Z",
            "评审截止修订为=2026-09-12T15:00Z",
            "corrected registration deadline=2026-09-01T10:00Z",
            "revised judging=2026-09-11T12:00Z",
            "corrected deadline=2026-09-03T11:00Z",
            "拟更正后的投稿截止=2026-09-04T17:00Z",
            "revised submissions preview=2026-09-05T18:00Z",
            "correctedsubmit by=2026-09-06T19:00Z",
        ))
        self.assertIsNone(infer(unrelated)[0])
        actual, _ = infer("提交截止=2026-09-09T09:00Z; " + unrelated)
        self.assertEqual(actual, instant("2026-09-09T09:00Z"))

    def test_unusable_correction_blocks_fallback_and_cherry_picking(self):
        original = "submit by=2026-10-01T09:00Z"
        good = "corrected submission deadline=2026-10-03T16:30:00Z"
        for value in (
            "2026-10-03T16:30:01Z",  # one second later
            "2026-10-03T16:30",  # missing offset
            "2026-10-04T02:30[Australia/Melbourne]",  # skipped local time
            "2026-04-05T02:30[Australia/Melbourne]",  # repeated local time
            "2026-09-31T16:30Z",  # invalid date
        ):
            other = f"更正后的提交截止={value}"
            for order in ((original, good, other), (other, good, original)):
                with self.subTest(order=order):
                    self.assertIsNone(infer("; ".join(order))[0])

    def test_single_incomplete_correction_invalidates_old_date(self):
        actual, _ = infer("提交截止=2026-05-12T15:00Z; 提交截止更正为=2026-05-13")
        self.assertIsNone(actual)


if __name__ == "__main__":
    unittest.main()
