import unittest
from pathlib import Path

from athena.codefix import run_case, score_case_source, screen
from athena.evals_codefix import CODEFIX_CASES

ROOT = Path(__file__).resolve().parent.parent


class CodeFixSuiteTests(unittest.TestCase):
    def test_splits_and_shape(self):
        train = [c for c in CODEFIX_CASES if c.split == "train"]
        holdout = [c for c in CODEFIX_CASES if c.split == "holdout"]
        self.assertEqual(len(train), 8)
        self.assertEqual(len(holdout), 6)
        ids = [c.id for c in CODEFIX_CASES]
        self.assertEqual(len(ids), len(set(ids)))
        for c in CODEFIX_CASES:
            self.assertIn(c.split, ("train", "holdout"))
            self.assertTrue(c.title.strip())
            self.assertGreaterEqual(len(c.checks), 4)
            self.assertIn(f"def {c.function}(", c.buggy_source)
            self.assertIn(f"def {c.function}(", c.reference_source)
            self.assertNotEqual(c.buggy_source, c.reference_source)

    def test_buggy_baseline_scores_zero_cases_but_passes_some_checks(self):
        # Observed with the verifier (GROW-4): every bundled bug fails
        # at least one check, yet each passes some - the checks are
        # satisfiable and the bugs are real, not rigged.
        for split, want_checks in (("train", (18, 40)), ("holdout", (13, 30))):
            s = score_case_source("buggy", split)
            self.assertEqual(s["passed"], 0, f"{split}: {s}")
            self.assertEqual((s["checks_passed"], s["checks_total"]),
                             want_checks, f"{split}: {s}")
            self.assertGreater(s["checks_passed"], 0)

    def test_reference_fixes_pass_everything(self):
        # The references are the answer key: if one failed, the checks
        # - not the fix - would be wrong.
        for split, want in (("train", 8), ("holdout", 6)):
            s = score_case_source("reference", split)
            self.assertEqual(s["passed"], want, f"{split}: {s}")
            self.assertEqual(s["checks_passed"], s["checks_total"])


class CodeFixVerifierTests(unittest.TestCase):
    def setUp(self):
        self.case = next(c for c in CODEFIX_CASES if c.id == "average-intdiv")

    def test_screen_rejects_imports_and_dunders(self):
        self.assertTrue(screen("import os\ndef average(nums):\n    return 0.0\n"))
        self.assertTrue(screen("def average(nums):\n    return nums.__class__\n"))
        self.assertEqual(screen(self.case.reference_source), [])

    def test_candidate_cannot_open_files(self):
        evil = "def average(nums):\n    return open('/etc/passwd').read()\n"
        r = run_case(evil, self.case)
        self.assertFalse(r["passed"])

    def test_candidate_that_raises_fails_the_case_not_the_verifier(self):
        boom = "def average(nums):\n    raise RuntimeError('boom')\n"
        r = run_case(boom, self.case)
        self.assertFalse(r["passed"])
        self.assertEqual(r["checks_passed"], 0)

    def test_infinite_loop_is_bounded(self):
        loop = "def average(nums):\n    while True:\n        pass\n"
        r = run_case(loop, self.case)
        self.assertFalse(r["passed"])

    def test_top_level_side_effects_rejected_without_execution(self):
        candidates = [
            "print('should never execute')\ndef average(nums):\n    return 1\n",
            "while True:\n    pass\ndef average(nums):\n    return 1\n",
            "x = [0] * 1000000\ndef average(nums):\n    return 1\n",
            "@staticmethod\ndef average(nums):\n    return 1\n",
            "def average(nums, x=2**100000):\n    return 1\n",
            "def average(nums: int):\n    return 1\n",
        ]
        for source in candidates:
            with self.subTest(source=source[:35]):
                self.assertTrue(screen(source))
                self.assertFalse(run_case(source, self.case)["passed"])

    def test_oversized_child_output_is_cut_off(self):
        # A huge result must not exhaust parent memory via capture_output.
        source = "def average(nums):\n    return 'x' * 300000\n"
        result = run_case(source, self.case)
        self.assertFalse(result["passed"])
        self.assertTrue(any("output exceeded" in x for x in result["errors"]), result)

    def test_print_is_rejected_before_execution(self):
        source = "def average(nums):\n    print('test')\n    return 0\n"
        self.assertTrue(screen(source))
        self.assertFalse(run_case(source, self.case)["passed"])

    def test_wrong_answer_fails_with_got_detail(self):
        wrong = "def average(nums):\n    return 42.0\n"
        r = run_case(wrong, self.case)
        self.assertFalse(r["passed"])
        self.assertTrue(any("got" in e for e in r["errors"]))


if __name__ == "__main__":
    unittest.main()
