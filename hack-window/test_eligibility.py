"""The exercise uses invented notices. These expectations are independent of UI output."""
from itertools import product
import json
import subprocess
import sys
import unittest
from unittest.mock import patch

import eligibility as el


# solo, remote, free, disclosed AI drafts, proxy allowed, personal statement required
EXPECTED = {
    "A01": ("++++?-", "match", "unknown", "expired", "keep"),
    "A02": ("------", "blocked", "denied", "keep", "keep"),
    "A03": ("++??+?", "review", "review", "keep", "keep"),
    "B01": ("++!!!-", "review", "conflict", "keep", "review"),
    "B02": ("++++++", "declare", "declare", "keep", "keep"),
    "B03": ("+++++-", "match", "conditional", "keep", "keep"),
}
SYMBOLS = {"yes": "+", "no": "-", "unknown": "?", "conflict": "!"}


class ConditionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = el.exercise()
        cls.rows = {r["id"]: r for r in cls.data["cases"]}
        cls.rules = json.loads((el.FIXTURES / "rules.json").read_text(encoding="utf-8"))

    def test_each_notice_and_stage(self):
        self.assertEqual(set(self.rows), set(EXPECTED))
        order = ["solo", "remote", "free", "ai", "proxy", "declaration"]
        for key, row in self.rows.items():
            actual = "".join(SYMBOLS[row["checks"][k]["answer"]] for k in order)
            states = tuple(row["windows"][v]["status"] for v in ["original", "updated"])
            self.assertEqual((actual, row["personal"], row["proxy"], *states), EXPECTED[key], key)

    def test_unknown_is_not_free_or_delegated(self):
        a = self.rows["A01"]["checks"]
        self.assertEqual(a["ai"]["answer"], "yes")
        self.assertEqual(a["proxy"], {"answer": "unknown", "references": ["材料说明"]})
        self.assertEqual(self.rows["A03"]["checks"]["free"], {"answer": "unknown", "references": []})
        self.assertTrue(all(c["answer"] == "unknown" for c in el.check_terms([]).values()))

    def test_same_rank_conflicts_keep_both_references(self):
        row = self.rows["B01"]
        for field in ("free", "ai", "proxy"):
            check = row["checks"][field]
            self.assertEqual(check["answer"], "conflict")
            self.assertEqual(len(check["references"]), 2)
        reversed_terms = list(reversed(self.rules[3]["terms"]))
        self.assertEqual(el.decide(el.check_terms(reversed_terms)), ("review", "conflict"))

    def test_missing_declaration_alone_prevents_full_delegation(self):
        checks = el.check_terms(self.rules[-1]["terms"][:-1])
        self.assertEqual(checks["proxy"]["answer"], "yes")
        self.assertEqual(el.decide(checks), ("review", "review"))

    def test_statement_blocks_proxy_even_if_materials_can_be_filed(self):
        row = self.rows["B02"]
        self.assertEqual(row["checks"]["proxy"]["answer"], "yes")
        self.assertEqual(row["checks"]["declaration"]["answer"], "yes")
        self.assertEqual(row["proxy"], "declare")
        self.assertIn("本人", row["windows"]["updated"]["note"])

    def test_aggregate_boundaries_for_all_four_state_combinations(self):
        conditional = 0
        for states in product(SYMBOLS, repeat=6):
            checks = {key: {"answer": state} for key, state in zip(el.FIELDS, states)}
            personal, proxy = el.decide(checks)
            expected_match = states[:4] == ("yes",)*4 and states[5] == "no"
            self.assertEqual(personal == "match", expected_match)
            self.assertEqual(proxy == "conditional", expected_match and states[4] == "yes")
            conditional += proxy == "conditional"
        self.assertEqual(conditional, 1)

    def test_all_references_are_specific_and_local(self):
        for r in self.rows.values():
            sources = {t["ref"] for t in r["terms"]}
            for check in r["checks"].values():
                self.assertTrue(set(check["references"]) <= sources)
                if check["answer"] != "unknown":
                    self.assertTrue(check["references"])
            self.assertTrue(all(set(t) == {"ref", "text"} for t in r["terms"]))
        self.assertNotIn("https://", json.dumps(self.data))

    def test_unknown_schema_duplicate_or_invalid_labels_fail_closed(self):
        term = self.rules[0]["terms"][0]
        for invalid in ([term, term], [dict(term, facts={"solo":1})],
                        [dict(term, facts={"solo":"no"})], [dict(term, facts={"fee":True})],
                        [dict(term, text="")], [dict(term, ref=None)]):
            with self.assertRaises(ValueError):
                el.check_terms(invalid)
        with self.assertRaises(ValueError):
            json.loads('{"proxy":false,"proxy":true}', object_pairs_hook=el.unique)

    def test_mismatched_title_or_edition_not_attached(self):
        for override in [{"edition": "R02"}, {"title": "无关合成项目"}, {"id": "A02"}]:
            rules = [{**self.rules[0], **override}, *self.rules[1:]]
            with patch.object(el.Path, "read_text", return_value=json.dumps(rules)), self.assertRaises(ValueError):
                el.exercise()

    def test_extension_only_affects_timing(self):
        row = self.rows["A01"]
        self.assertEqual(row["windows"]["original"]["deadline"], "2026-12-13T15:00:00+11:00")
        self.assertEqual(row["windows"]["updated"]["deadline"], "2026-12-13T17:00:00+11:00")
        self.assertEqual(row["windows"]["updated"]["changes"][0]["id"], "N31")
        self.assertEqual(row["proxy"], "unknown")
        conflict = self.rows["B01"]["windows"]["updated"]
        self.assertIsNone(conflict["deadline"])
        self.assertIn("时区", conflict["changes"][0]["problem"])
        for item in self.rows.values():
            for win in item["windows"].values():
                self.assertNotIn("checks", win)
        self.assertEqual(sum(r["windows"]["updated"]["status"]=="keep" for r in self.rows.values()),5)

    def test_closed_and_unknown_time_block_otherwise_matching_profile(self):
        for state in ["review", "expired"]:
            self.assertIn(el.TIMES[state], el.summary(state, "match", "conditional"))
            self.assertNotIn("已列条件相符", el.summary(state, "match", "conditional"))

    def test_cli_and_page_use_identical_result(self):
        raw = subprocess.check_output([sys.executable,"-B","eligibility.py","--demo"],cwd=el.ROOT)
        script = (el.ROOT / "eligibility-data.js").read_text(encoding="utf-8")
        self.assertEqual(json.loads(raw), self.data)
        self.assertEqual(json.loads(script.split("const ELIGIBILITY = ",1)[1].rstrip(";\n")), self.data)


if __name__ == "__main__":
    unittest.main()
