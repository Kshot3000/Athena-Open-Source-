"""Round 1 sealed-round integrity (GROW-2).

The holdout file (council/sealed/round1.holdout.json) is author-local and
git-ignored: tests that touch it skip on machines where it is absent, but
the manifest and the public train split are checked everywhere.
"""
import json
import unittest
from pathlib import Path

from athena.evals import CASES
from athena.evals_adversarial import ADVERSARIAL_CASES
from athena.evals_sealed_r1 import SEALED_R1_CASES
from athena.evals_semantic import SEMANTIC_CASES
from athena.evals_semantic_hard import HARD_CASES
from athena.sealed import file_sha256
from athena.selfmod import run_subject

ROOT = Path(__file__).resolve().parent.parent
ROUTES = {"finance", "code", "research", "ops"}
MANIFEST = ROOT / "tests" / "fixtures" / "round1.manifest.json"
HOLDOUT = ROOT / "council" / "sealed" / "round1.holdout.json"


class SealedRound1Tests(unittest.TestCase):
    def test_train_split_shape(self):
        self.assertEqual(len(SEALED_R1_CASES), 12)
        self.assertTrue(all(c.split == "train" for c in SEALED_R1_CASES))

    def test_cases_are_well_formed(self):
        for c in SEALED_R1_CASES:
            self.assertIn(c.expected_route, ROUTES)
            self.assertIn(c.split, ("train", "holdout"))
            self.assertTrue(c.task.strip())

    def test_no_duplicates_and_no_overlap_with_other_suites(self):
        tasks = [c.task for c in SEALED_R1_CASES]
        self.assertEqual(len(tasks), len(set(tasks)))
        other = ({c.task for c in CASES} | {c.task for c in SEMANTIC_CASES}
                 | {c.task for c in ADVERSARIAL_CASES}
                 | {c.task for c in HARD_CASES})
        self.assertFalse(set(tasks) & other)

    def test_suite_exposes_a_real_weakness(self):
        # Pinned source: the v0.4.0 adopted subject in proposals/ is
        # immutable council history, so this cannot drift when the live
        # lab subject later improves.
        source = (ROOT / "proposals" / "claude_adversarial_v1.py").read_text()
        s = run_subject(source, "train", cases_list=SEALED_R1_CASES)
        self.assertEqual(s["total"], 12)
        self.assertLess(s["rate"], 0.5, "train should expose the weakness")

    def test_manifest_is_sealed_and_internally_consistent(self):
        m = json.loads(MANIFEST.read_text())
        self.assertEqual(m["round"], "round-1")
        self.assertEqual(m["author"], "local")
        self.assertEqual(m["holdout_case_count"], 8)
        self.assertEqual(m["status"], "sealed")
        self.assertEqual(len(m["holdout_sha256"]), 64)
        # when the sealed holdout file is present on this machine it must
        # match the committed hash byte-for-byte
        if HOLDOUT.exists():
            self.assertEqual(m["holdout_sha256"], file_sha256(HOLDOUT))

    def test_holdout_file_shape_when_present(self):
        if not HOLDOUT.exists():
            self.skipTest("sealed holdout file is author-local; not present")
        cases = json.loads(HOLDOUT.read_text())
        self.assertEqual(len(cases), 8)
        for c in cases:
            self.assertIn(c["expected_route"], ROUTES)
            self.assertTrue(c["task"].strip())
        # holdout phrasings must not reuse train phrasings
        train_tasks = {c.task for c in SEALED_R1_CASES}
        self.assertFalse({c["task"] for c in cases} & train_tasks)


if __name__ == "__main__":
    unittest.main()
