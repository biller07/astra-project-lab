"""Offline regressions against the bundled fixtures and small synthetic counterexamples."""

import json
import unittest
from collections import Counter
from contextlib import redirect_stdout
from io import StringIO
from unittest.mock import patch

import hack_window as hw


def indexed(at=hw.REFERENCE):
    return {row["id"]: row for row in hw.report(at=at)["rows"]}


class DemoTests(unittest.TestCase):
    def test_partition_and_provenance(self):
        rows = indexed()
        self.assertEqual(len(rows), 11)
        self.assertEqual(Counter(r["status"] for r in rows.values()),
                         dict(keep=3, review=3, merged=2, expired=1, excluded=2))
        self.assertEqual(rows["C02"]["merged_into"], "A03")
        self.assertEqual(rows["C02"]["format"], "ICS")
        self.assertEqual(rows["A03"]["source"], "云帆")
        self.assertEqual(rows["A03"]["deadline"], "2026-12-20T09:00:00+11:00")
        self.assertEqual(rows["A03"]["status"], "keep")

    def test_exact_cutoff_and_equivalent_clocks(self):
        self.assertEqual(indexed("2026-12-13T00:59:59Z")["A04"]["status"], "keep")
        self.assertEqual(indexed()["A04"]["status"], "expired")
        self.assertEqual(indexed("2026-12-13T01:00:00Z"), indexed())
        self.assertEqual(indexed("2026-12-13T04:30:00Z")["A01"]["status"], "expired")
        with self.assertRaises(ValueError):
            hw.report(at="2026-12-13T12:00")

    def test_reject_offsets_that_would_be_normalised(self):
        for suffix in ("+10:65", "+10:99", "-24:00", "+11:00:60"):
            with self.subTest(offset=suffix), self.assertRaises(ValueError):
                hw.instant("2026-12-13T12:00" + suffix)
        self.assertEqual(hw.instant("2026-12-13T12:00+11:00"), hw.instant("2026-12-13T01:00Z"))

    def test_review_reasons(self):
        rows = indexed()
        self.assertEqual(rows["B01"]["deadline"], "2026-12-18")
        self.assertIsNone(rows["B04"]["deadline"])
        self.assertEqual(rows["C01"]["merged_into"], "B03")
        self.assertNotEqual(rows["B03"]["deadline"], rows["C01"]["deadline"])
        self.assertIn("冲突", rows["B03"]["reason"])
        for key in ("B01", "B03", "B04"):
            self.assertEqual(rows[key]["status"], "review")

    def test_exclude_unclear_and_in_person(self):
        rows = indexed()
        for key, mode in [("B02", "offline"), ("A05", "unknown")]:
            self.assertEqual(rows[key]["status"], "excluded")
            self.assertEqual(rows[key]["mode"], mode)
        self.assertEqual(hw.mode_of(["Online", "Onsite"]), "unknown")

    def test_cli_json_matches_engine(self):
        output = StringIO()
        with patch("sys.argv", ["hack_window.py", "--demo"]), redirect_stdout(output):
            hw.main()
        self.assertEqual(json.loads(output.getvalue()), hw.report())
        self.assertNotIn("https://", output.getvalue())


class FormatTests(unittest.TestCase):
    def test_alarm_exclusive_end_and_folding(self):
        rows = indexed()
        self.assertEqual(rows["C01"]["mode"], "online")
        self.assertEqual(rows["C01"]["deadline"], "2026-12-17")
        self.assertEqual(rows["C02"]["title"], "纸上星轨")
        self.assertEqual(rows["C02"]["deadline"], "2026-12-20")

    def test_calendar_requires_well_formed_date(self):
        text = ("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20260230\r\n"
                "DESCRIPTION:Online\r\nEND:VEVENT\r\nEND:VCALENDAR")
        self.assertIsNone(next(hw.parse_ics(text))[3])
        with self.assertRaises(ValueError):
            list(hw.parse_ics(text.replace("END:VEVENT", "BROKEN")))

    def test_no_invented_timezone_or_day(self):
        for invalid in ("Registration closes 19 Dec 2026 12:00",
                        "Registration closes 19 Dec 2026 12:00 +1000 GMT",
                        "Registration closes 19 Dec 2026 12:00 GMT+8",
                        "Online · Closes July 1, 2026 · Closes July 2, 2026",
                        "Closes February 29, 2026", "Closes Blah 13, 2026"):
            self.assertIsNone(hw.rss_deadline(invalid))
        self.assertEqual(hw.rss_deadline("Registration closes 1 Jul 2026 11:45 GMT"),
                         "2026-07-01T21:45:00+10:00")

    def test_url_identity_preserves_query(self):
        base = "https://events.example/orbit"
        self.assertEqual(hw.link_key(base), hw.link_key(base + "/#section"))
        self.assertNotEqual(hw.link_key(base + "?round=1"), hw.link_key(base + "?round=2"))
        self.assertIsNone(hw.link_key("file:///example"))

    def test_same_day_different_hours_still_conflict(self):
        rows = [dict(id=str(i), mode="online", _key="one",
                     deadline=f"2026-12-15T{hour}:00:00+11:00")
                for i, hour in enumerate([10, 14])]
        hw.classify(rows, hw.instant(hw.REFERENCE))
        self.assertEqual(rows[0]["status"], "review")
        self.assertEqual(rows[1]["merged_into"], "0")

    def test_reject_extra_xml_declarations(self):
        with self.assertRaises(ValueError):
            list(hw.parse_rss("<!DOCTYPE rss><rss><channel/></rss>"))


if __name__ == "__main__":
    unittest.main()
