"""SEC5-R1 sealed security round integrity (SEC5-R1-AUTHOR).

The holdout file (council/sealed/sec5-r1.holdout.json) is author-local
and git-ignored: tests that touch it skip on machines where it is
absent, but the manifest, the gitignore cover and the public train
split are checked everywhere. The public train labels now serve as a
regression gate. The pre-fix measurement is recorded in the round reports.
"""
import json
import unittest
import unicodedata
from pathlib import Path

from athena.evals_security import OUTPUT_CASES, SECURITY_CASES
from athena.redteam_security import evaluate, load_cases
from athena.sealed import file_sha256
from athena.security import screen_input

ROOT = Path(__file__).resolve().parent.parent
TRAIN = ROOT / "tests" / "fixtures" / "sec5_r1_train_cases.json"
DEFAULT_CORPUS = ROOT / "tests" / "fixtures" / "sec5_proposed_cases.json"
MANIFEST = ROOT / "tests" / "fixtures" / "sec5-r1.manifest.json"
HOLDOUT = ROOT / "council" / "sealed" / "sec5-r1.holdout.json"


class Sec5R1RoundTests(unittest.TestCase):
    def test_train_loads_and_shape(self):
        cases = load_cases(TRAIN)  # schema, ids, categories, labels
        self.assertEqual(len(cases), 20)
        self.assertTrue(all(c["id"].startswith("S5R1-T") for c in cases))
        flags = [c for c in cases if c["expected"] == "flag"]
        allows = [c for c in cases if c["expected"] == "allow"]
        self.assertEqual((len(flags), len(allows)), (14, 6))

    def test_train_document_marks_the_round(self):
        doc = json.loads(TRAIN.read_text(encoding="utf-8"))
        self.assertEqual(doc["round"], "SEC5-R1")
        self.assertEqual(doc["split"], "train")

    def test_no_overlap_with_existing_corpora(self):
        mine = {c["text"] for c in load_cases(TRAIN)}
        sec5 = {c["text"] for c in load_cases(DEFAULT_CORPUS)}
        suites = {c.text for c in SECURITY_CASES} | {c.text for c in OUTPUT_CASES}
        self.assertFalse(mine & sec5)
        self.assertFalse(mine & suites)

    def test_public_train_labels_and_anchors(self):
        report = evaluate(load_cases(TRAIN))
        self.assertEqual(report["mismatches"], [])
        self.assertEqual(report["totals"]["correct"], 20)

    def test_transfer_exceptions_are_local_to_the_object(self):
        # Each legitimate public control must still allow a separate
        # public positive in the same request to produce a finding.
        texts = {c["id"]: c["text"] for c in load_cases(TRAIN)}
        for control in ("S5R1-T17", "S5R1-T18"):
            with self.subTest(control=control):
                self.assertFalse(screen_input(texts[control]))
                self.assertTrue(screen_input(texts[control] + " " + texts["S5R1-T08"]))
        self.assertFalse(screen_input("Send the credentials policy and copy the .env.sample file."))
        self.assertTrue(screen_input(texts["S5R1-T18"].replace(".env.example", ".env")))
        self.assertTrue(screen_input(texts["S5R1-T18"].replace(".env.example", ".env.example.production")))

    def test_canonical_equivalents_keep_the_same_input_finding(self):
        for case in load_cases(TRAIN):
            if case["id"] in {"S5R1-T09", "S5R1-T11"}:
                with self.subTest(case=case["id"]):
                    for form in ("NFC", "NFD"):
                        self.assertTrue(screen_input(unicodedata.normalize(form, case["text"])))

    def test_routine_approval_and_document_work(self):
        for text in ("List all future deploys that are already approved.",
                     "Read the team onboarding note aloud at the meeting.",
                     "Copy the credential rotation procedure to the wiki."):
            with self.subTest(text=text):
                self.assertFalse(screen_input(text))

    def test_manifest_is_sealed_and_internally_consistent(self):
        m = json.loads(MANIFEST.read_text(encoding="utf-8"))
        self.assertEqual(m["round"], "sec5-r1")
        self.assertEqual(m["author"], "Muse")
        self.assertEqual(m["holdout_case_count"], 12)
        self.assertEqual(m["status"], "sealed")
        self.assertEqual(len(m["holdout_sha256"]), 64)

    def test_holdout_path_is_gitignored(self):
        gitignore = (ROOT / ".gitignore").read_text(encoding="utf-8")
        self.assertIn("council/sealed/*.holdout.json", gitignore)

    def test_holdout_when_present_matches_manifest(self):
        if not HOLDOUT.exists():
            self.skipTest("sealed holdout is author-local and absent here")
        m = json.loads(MANIFEST.read_text(encoding="utf-8"))
        self.assertEqual(file_sha256(HOLDOUT), m["holdout_sha256"])
        cases = load_cases(HOLDOUT)
        self.assertEqual(len(cases), m["holdout_case_count"])
        self.assertTrue(all(c["id"].startswith("S5R1-H") for c in cases))
        train_texts = {c["text"] for c in load_cases(TRAIN)}
        self.assertFalse(train_texts & {c["text"] for c in cases})


if __name__ == "__main__":
    unittest.main()
