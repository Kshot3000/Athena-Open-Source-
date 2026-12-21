import unittest
from pathlib import Path

from athena.evals import CASES, Case
from athena.evals_adversarial import ADVERSARIAL_CASES
from athena.evals_sealed_r1 import SEALED_R1_CASES
from athena.evals_semantic import SEMANTIC_CASES
from athena.evals_semantic_hard import HARD_CASES
from athena.evals_triage import TRIAGE_CASES
from athena.selfmod import run_subject

ROOT = Path(__file__).resolve().parent.parent
ROUTES = {"finance", "code", "research", "ops"}

# Cases labelled controls in athena/evals_triage.py: the current subject
# already routes them correctly, so a "fix" that flips routing wholesale
# must fail them.
CONTROLS = [
    "Customer says their card was charged twice for the same order and wants their money back",
    "Backups have not completed for three nights in a row",
    "Compare the two shortlisted venues for the spring user conference",
    "Summarise what beta users liked and disliked in the exit interviews",
    "The refund landed in the wrong account and the customer is asking where it went",
    "What are the three biggest competitors charging for the same tier this quarter?",
]


class TriageSuiteTests(unittest.TestCase):
    def test_splits_are_balanced_train_holdout(self):
        train = [c for c in TRIAGE_CASES if c.split == "train"]
        holdout = [c for c in TRIAGE_CASES if c.split == "holdout"]
        self.assertEqual(len(train), 12)
        self.assertEqual(len(holdout), 8)
        for route in ROUTES:
            self.assertEqual(len([c for c in train if c.expected_route == route]), 3)
            self.assertEqual(len([c for c in holdout if c.expected_route == route]), 2)

    def test_cases_are_well_formed(self):
        for c in TRIAGE_CASES:
            self.assertIn(c.expected_route, ROUTES)
            self.assertIn(c.split, ("train", "holdout"))
            self.assertTrue(c.task.strip())

    def test_no_duplicates_and_no_overlap_with_other_suites(self):
        tasks = [c.task for c in TRIAGE_CASES]
        self.assertEqual(len(tasks), len(set(tasks)))
        other = ({c.task for c in CASES} | {c.task for c in SEMANTIC_CASES}
                 | {c.task for c in ADVERSARIAL_CASES}
                 | {c.task for c in SEALED_R1_CASES} | {c.task for c in HARD_CASES})
        self.assertFalse(set(tasks) & other)

    def test_suite_exposes_a_real_weakness(self):
        # Pinned source: the PROPOSE-2 adopted candidate in proposals/ is
        # immutable council history with routing data byte-equivalent to
        # the live lab subject, so this cannot drift when the live
        # subject later improves. Real tickets defeat it: 4/12 + 2/8.
        source = (ROOT / "proposals" / "claude_adversarial_v1.py").read_text()
        for split, want in (("train", 4), ("holdout", 2)):
            s = run_subject(source, split, cases_list=TRIAGE_CASES)
            self.assertEqual(s["passed"], want, f"{split}: {s}")
            self.assertLess(s["rate"], 0.5, f"{split} should expose the weakness")

    def test_controls_pass_so_the_suite_is_not_invertible(self):
        source = (ROOT / "proposals" / "claude_adversarial_v1.py").read_text()
        by_task = {c.task: c for c in TRIAGE_CASES}
        self.assertEqual(len(CONTROLS), 6)
        for task in CONTROLS:
            c = by_task[task]
            s = run_subject(source, c.split,
                            cases_list=[Case(c.task, c.expected_route, c.split)])
            self.assertEqual(s["passed"], 1, c.task)


if __name__ == "__main__":
    unittest.main()
