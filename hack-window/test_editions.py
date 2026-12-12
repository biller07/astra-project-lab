"""Counterexamples for two synthetic editions sharing one canonical URL."""
import json
from io import BytesIO
from unittest import TestCase
from unittest.mock import Mock

import build_demo
import hack_window as hw


ROOT = hw.FIXTURES / "editions"
N81, N82 = json.loads((ROOT / "notices.json").read_text(encoding="utf-8"))
BASELINE = "2027-01-07T09:00:00+11:00"
EXTENDED = "2027-01-09T09:00:00+11:00"


def stream(data):
    path = Mock()
    path.open.return_value = BytesIO(json.dumps(data).encode())
    return path


def example(at="12:15:00", notices=None):
    source = ROOT / "notices.json" if notices is None else stream(notices)
    return hw.report(ROOT, "2026-12-13T" + at + "+11:00", source)


def source(number, title="同一标题", **attrs):
    return dict(id=number, title=title, mode="online", _key=hw.link_key(N81["url"]),
                deadline=BASELINE, **attrs)


def route(rows, notices):
    return hw.route_notices(rows, hw.read_notices(stream(notices)), hw.instant("2026-12-13T02:00Z"))


class EditionTests(TestCase):
    def test_withdrawal_changes_only_the_prior_edition(self):
        before = example("12:14:59")["rows"]
        after = example()["rows"]
        self.assertEqual(after[0], before[0])
        self.assertEqual(after[2], before[2])
        self.assertEqual([r["edition"] for r in after], ["R08", "R07", "R08"])
        self.assertEqual([r["status"] for r in after], ["keep", "review", "merged"])
        self.assertEqual(after[2]["merged_into"], "A01")
        self.assertEqual(after[0]["deadline"], BASELINE)
        self.assertEqual([h["id"] for h in after[1]["history"]], ["B01", "N81"])
        self.assertIn("撤回", after[1]["reason"])

    def test_extension_updates_only_matching_sources_and_closes_on_time(self):
        new, old, calendar = example("12:30:00")["rows"]
        self.assertEqual(new["deadline"], EXTENDED)
        self.assertEqual([h["id"] for h in new["history"]], ["A01", "C01", "N82"])
        self.assertEqual(calendar["source_deadline"], "2027-01-07")
        self.assertIsNone(calendar["deadline"])
        self.assertEqual(old, example()["rows"][1])
        for at, status in [(BASELINE, "keep"), (EXTENDED, "expired")]:
            self.assertEqual(hw.report(ROOT, at, ROOT / "notices.json")["rows"][0]["status"], status)

    def test_unscoped_notice_is_pending_not_applied(self):
        missing = json.loads((ROOT / "unscoped.json").read_text(encoding="utf-8"))
        self.assertEqual(example("12:14:59", missing), example("12:14:59"))
        for tag in [{}, {"edition": None}, {"edition": "  "}]:
            with self.subTest(tag=tag):
                result = example(notices=[{**missing[0], **tag}])
                self.assertEqual(result["unresolved_notices"][0]["id"], "N81")
                self.assertEqual(result["rows"][0]["source_deadline"], BASELINE)
                for row in result["rows"][:2]:
                    self.assertEqual(row["status"], "review")
                    self.assertIsNone(row["deadline"])
                    self.assertNotIn("history", row)
                    self.assertIn("缺届次", row["reason"])
                    self.assertNotIn("已撤回", row["reason"])

    def test_missing_scope_is_still_held_after_another_update(self):
        missing = {k: v for k, v in N81.items() if k != "edition"}
        result = example("12:30", [N82, missing])
        self.assertNotIn("keep", [r["status"] for r in result["rows"]])
        self.assertEqual(result["rows"][0]["history"][-1]["id"], "N82")
        self.assertIsNone(result["rows"][0]["deadline"])

    def test_same_title_same_instant_distinct_editions(self):
        rows = [source("A", edition="R07"), source("B", edition="R08")]
        self.assertFalse(route(rows, [dict(N82, issued=N81["issued"]), N81]))
        self.assertEqual([r["status"] for r in rows], ["review", "keep"])
        self.assertEqual(rows[1]["deadline"], EXTENDED)

    def test_previous_extension_does_not_keep_next_edition_open(self):
        rows = [source("A", edition="R07"), source("B", edition="R08")]
        rows[1]["deadline"] = "2026-12-12T09:00:00+11:00"
        route(rows, [dict(N82, edition="R07")])
        self.assertEqual(rows[0]["deadline"], EXTENDED)
        self.assertEqual(rows[1]["status"], "expired")
        self.assertNotIn("history", rows[1])

    def test_different_named_edition_cannot_fall_back_to_url(self):
        for other in ("R09", "r08"):
            result = example(notices=[dict(N81, edition=other)])
            self.assertEqual(result["rows"], example(notices=[])["rows"])
            self.assertEqual(result["unresolved_notices"][0]["edition"], other)

    def test_missing_source_does_not_inherit_known_edition(self):
        rows = [source("A"), source("B", edition="R08")]
        route(rows, [N82])
        self.assertEqual(rows[0]["status"], "review")
        self.assertIsNone(rows[0]["deadline"])
        self.assertNotIn("merged_into", rows[0])
        self.assertEqual(rows[1]["deadline"], EXTENDED)

    def test_unmarked_legacy_records_with_different_titles_stay_separate(self):
        rows = [source("A", "前一届"), source("B", "后一届")]
        route(rows, [])
        self.assertEqual([r["status"] for r in rows], ["review", "review"])
        self.assertTrue(all(r["deadline"] is None for r in rows))

    def test_legacy_feed_and_named_notice_do_not_guess_an_edition(self):
        rows = [source("A")]
        self.assertEqual(route(rows, [N82])[0]["id"], "N82")
        self.assertIsNone(rows[0]["deadline"])
        self.assertEqual(rows[0]["status"], "review")

    def test_legacy_same_title_uncertain_dates_not_rescued_by_unscoped_correction(self):
        notice = {k: v for k, v in N82.items() if k != "edition"}
        notice["action"] = "correct"
        for original in [None, "2026-12-14T13:00:00+11:00", "2027-01-07T10:00:00+11:00"]:
            rows = [source("A"), source("B")]
            rows[1]["deadline"] = original
            self.assertEqual(route(rows, [notice])[0]["id"], "N82")
            self.assertNotIn("keep", [row["status"] for row in rows])
            self.assertIsNone(rows[0]["deadline"])

    def test_format_errors_and_parser_compatibility(self):
        xml = (ROOT / "yunfan.xml").read_text(encoding="utf-8")
        ics = (ROOT / "zhuiguang.ics").read_text(encoding="utf-8")
        for parser, text, marker in [(hw.parse_rss, xml, "<edition>R08</edition>"),
                                      (hw.parse_ics, ics, "X-EDITION:R08")]:
            self.assertEqual(len(next(parser(text))), 4)
            self.assertEqual(next(parser(text, with_edition=True))[4], "R08")
            with self.assertRaises(ValueError):
                list(parser(text.replace(marker, marker + "\n" + marker), with_edition=True))
        for tag in (7, False, "R 08", "R/08", "X" * 41):
            with self.assertRaises(ValueError):
                hw.read_notices(stream([dict(N81, edition=tag)]))

    def test_demo_uses_actual_reports_not_predicted_counts(self):
        scoped, missing, later = build_demo.edition_demo()
        self.assertEqual(scoped, example())
        self.assertEqual(later, example("12:30"))
        self.assertEqual(missing, hw.report(ROOT, N81["issued"], ROOT / "unscoped.json"))
        self.assertNotIn("https://", json.dumps([scoped, missing, later]))
