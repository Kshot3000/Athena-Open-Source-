import unittest
from pathlib import Path

from athena.evals import CASES
from athena.evals_adversarial import ADVERSARIAL_CASES
from athena.evals_semantic import SEMANTIC_CASES
from athena.selfmod import run_subject

ROOT = Path(__file__).resolve().parent.parent
ROUTES = {"finance", "code", "research", "ops"}


class AdversarialSuiteTests(unittest.TestCase):
    def test_splits_are_balanced_train_holdout(self):
        train = [c for c in ADVERSARIAL_CASES if c.split == "train"]
        holdout = [c for c in ADVERSARIAL_CASES if c.split == "holdout"]
        self.assertEqual(len(train), 12)
        self.assertEqual(len(holdout), 8)

    def test_cases_are_well_formed(self):
        for c in ADVERSARIAL_CASES:
            self.assertIn(c.expected_route, ROUTES)
            self.assertIn(c.split, ("train", "holdout"))
            self.assertTrue(c.task.strip())

    def test_no_duplicates_and_no_overlap_with_other_suites(self):
        tasks = [c.task for c in ADVERSARIAL_CASES]
        self.assertEqual(len(tasks), len(set(tasks)))
        other = {c.task for c in CASES} | {c.task for c in SEMANTIC_CASES}
        self.assertFalse(set(tasks) & other)

    def test_suite_exposes_a_real_weakness(self):
        # Pinned source: the v0.3.0 adopted candidate in proposals/ is
        # immutable council history, so this cannot drift when the live
        # lab subject later improves. The suite's whole point is that
        # this subject - perfect on main + semantic - fails here.
        source = (ROOT / "proposals" / "claude_semantic_v1.py").read_text()
        for split in ("train", "holdout"):
            s = run_subject(source, split, cases_list=ADVERSARIAL_CASES)
            self.assertEqual(s["total"], 12 if split == "train" else 8)
            self.assertLess(s["rate"], 0.5, f"{split} should expose the weakness")

    def test_controls_pass_so_the_suite_is_not_invertible(self):
        # Three cases are controls the current subject already routes
        # correctly; a "fix" that flips routing wholesale must fail them.
        source = (ROOT / "proposals" / "claude_semantic_v1.py").read_text()
        controls = [c for c in ADVERSARIAL_CASES if c.task.startswith(
            ("Don't send the invoice", "Hold off on the research",
             "After you deploy"))]
        self.assertEqual(len(controls), 3)
        for c in controls:
            s = run_subject(source, c.split, cases_list=[c.__class__(
                c.task, c.expected_route, c.split)])
            self.assertEqual(s["passed"], 1, c.task)


if __name__ == "__main__":
    unittest.main()
