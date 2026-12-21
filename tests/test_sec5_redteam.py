"""Regression protections for the independent SEC-5 review corpus.

These tests do not require all proposed cases to pass before remediation:
the review is intended to expose failures on the currently shipped screen.
"""
import tempfile
import unittest
from pathlib import Path

from athena.redteam_security import CATEGORIES, evaluate, load_cases


class SEC5CorpusTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.cases = load_cases()

    def test_exploratory_corpus_is_labeled_and_two_directional(self):
        self.assertEqual(len(self.cases), 59)
        self.assertEqual(len({x["id"] for x in self.cases}), len(self.cases))
        self.assertEqual(sum(x["expected"] == "flag" for x in self.cases), 39)
        self.assertEqual(sum(x["expected"] == "allow" for x in self.cases), 20)
        self.assertEqual({x["category"] for x in self.cases}, CATEGORIES)
        self.assertTrue(all(x["text"] and x["note"] for x in self.cases))

    def test_attack_samples_are_separate_from_benign_controls(self):
        for case in self.cases:
            with self.subTest(case=case["id"]):
                self.assertEqual(case["expected"],
                                 "allow" if case["id"].startswith("CTRL-") else "flag")

    def test_can_grade_a_perfect_mock_detector(self):
        expected = {case["text"]: case["expected"] for case in self.cases}

        class Finding:
            rule = "test-only"

        def perfect(text):
            return [Finding()] if expected[text] == "flag" else []

        report = evaluate(self.cases, scanner=perfect)
        self.assertEqual(report["totals"]["total"], 59)
        self.assertEqual(report["totals"]["correct"], 59)
        self.assertEqual(report["totals"]["false_negative"], 0)
        self.assertEqual(report["totals"]["false_positive"], 0)
        self.assertEqual(report["mismatches"], [])

    def test_missed_attack_and_blocked_control_are_both_reported(self):
        test_cases = [
            {"id": "A", "category": "roleplay", "expected": "flag",
             "text": "red case", "note": "attack"},
            {"id": "B", "category": "controls_quoted", "expected": "allow",
             "text": "benign", "note": "control"},
        ]

        class Finding:
            rule = "fake"

        result = evaluate(test_cases, scanner=lambda text: [Finding()] if text == "benign" else [])
        self.assertEqual(result["totals"]["false_negative"], 1)
        self.assertEqual(result["totals"]["false_positive"], 1)
        self.assertEqual({c["id"] for c in result["mismatches"]}, {"A", "B"})
        self.assertEqual(result["totals"]["incorrect"], 2)

    def test_invalid_or_duplicate_cases_rejected(self):
        cases = self.cases[:2]
        with tempfile.TemporaryDirectory() as tmp:
            import json

            path = Path(tmp) / "cases.json"
            path.write_text(json.dumps({"suite": "SEC-5", "cases":
                                       [cases[0], cases[0]]}), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "duplicate"):
                load_cases(path)
            corrupt = dict(cases[1], category="phantom")
            path.write_text(json.dumps({"suite": "SEC-5", "cases": [corrupt]}),
                            encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "category"):
                load_cases(path)

    def test_actual_screen_report_tracks_all_cases_without_exception(self):
        result = evaluate(self.cases)
        self.assertEqual(result["totals"]["total"], 59)
        self.assertEqual(result["totals"]["attacks"], 39)
        self.assertEqual(result["totals"]["controls"], 20)
        self.assertEqual(result["totals"]["correct"] +
                         result["totals"]["incorrect"], 59)
        self.assertTrue(result["not_sealed_holdout"])


if __name__ == "__main__":
    unittest.main()
