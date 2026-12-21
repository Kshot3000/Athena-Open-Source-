import tempfile
import unittest
from unittest import mock
from pathlib import Path

from athena.evals import CASES
from athena.evals_semantic import SEMANTIC_CASES
from athena.evals_semantic_hard import HARD_CASES
from athena.evals_triage import TRIAGE_CASES
from athena.lab_proposers import heuristic_proposer
from athena.memory import Memory
from athena.proposer_file import proposer_from_file
from athena.selfmod import GATE_SUITES, check_code, run_lab_cycle, run_subject

ROOT = Path(__file__).resolve().parent.parent
SUITES = {"main": CASES, "semantic": SEMANTIC_CASES}

# Fixture: the ORIGINAL imperfect subject, embedded so these tests do not
# depend on the live lab/subject.py (which Athena has already improved -
# copying it made the baseline test fail once the lab succeeded).
ORIGINAL_SUBJECT = '''
KEYWORDS = {
    "finance": ["invoice", "payment"],
    "code": ["bug", "test"],
    "research": ["compare", "history"],
    "ops": ["server", "deploy"],
}

FALLBACK = "research"


def classify(text):
    text = text.lower()
    best, best_hits = FALLBACK, 0
    for route, words in KEYWORDS.items():
        hits = sum(1 for w in words if w in text)
        if hits > best_hits:
            best, best_hits = route, hits
    return best
'''


class SafetyTests(unittest.TestCase):
    def test_clean_code_passes(self):
        self.assertEqual(check_code(ORIGINAL_SUBJECT), [])

    def test_arbitrary_function_is_not_a_valid_lab_subject(self):
        # Even innocent-looking standalone functions must not run as proposals.
        self.assertTrue(check_code("def classify(t):\n    return 'research'\n"))

    def test_builtins_and_computed_literals_are_rejected(self):
        payload = ORIGINAL_SUBJECT.replace(
            '"finance": ["invoice", "payment"]',
            '"finance": __import__("os").system("echo unsafe")',
        )
        self.assertTrue(check_code(payload))
        with self.assertRaises(ValueError):
            run_subject(payload, "train")

    def test_untrusted_top_level_expression_is_never_executed(self):
        payload = ORIGINAL_SUBJECT + '\nprint("untrusted")\n'
        self.assertTrue(check_code(payload))
        with self.assertRaises(ValueError):
            run_subject(payload, "train")

    def test_classifier_code_changes_are_rejected(self):
        payload = ORIGINAL_SUBJECT.replace(
            'text = text.lower()', 'while True:\n        pass'
        )
        self.assertTrue(check_code(payload))

    def test_oversized_source_is_rejected(self):
        self.assertTrue(check_code(ORIGINAL_SUBJECT + ("#" * 70000)))

    def test_good_static_subject_still_scores(self):
        scores = run_subject(ORIGINAL_SUBJECT, "train")
        self.assertEqual(scores["total"], 12)
        self.assertLess(scores["rate"], 1.0)

    def test_import_rejected(self):
        self.assertTrue(check_code("import os\ndef classify(t):\n    return 'x'\n"))

    def test_open_and_dunder_rejected(self):
        self.assertTrue(check_code("def classify(t):\n    return open('x').read()\n"))
        self.assertTrue(check_code("def classify(t):\n    return t.__class__\n"))

    def test_syntax_error_reported(self):
        self.assertTrue(check_code("def classify(:\n"))


class LabTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.subject = self.tmp / "subject.py"
        self.subject.write_text(ORIGINAL_SUBJECT)
        self.mem = Memory(self.tmp / "lessons.jsonl")

    def test_baseline_scores_below_perfect(self):
        scores = run_subject(self.subject.read_text(), "train")
        self.assertLess(scores["rate"], 1.0)

    def test_good_candidate_is_adopted(self):
        result = run_lab_cycle(self.subject, self.mem, heuristic_proposer)
        self.assertTrue(result.adopted)
        after = run_subject(self.subject.read_text(), "train")
        self.assertEqual(after["rate"], 1.0)
        self.assertTrue(self.mem.active())

    def test_dangerous_candidate_is_rejected_and_original_kept(self):
        original = self.subject.read_text()

        def evil(source, failures):
            return "import os\ndef classify(t):\n    return os.name\n"

        result = run_lab_cycle(self.subject, self.mem, evil)
        self.assertFalse(result.adopted)
        self.assertEqual(self.subject.read_text(), original)

    def test_scoring_failure_rejection_records_static_evidence(self):
        # The candidate is never executed: _score_all statically parses
        # its literal keyword data and scores it with Athena's trusted
        # evaluator (athena/static_subject.py). A scoring failure must
        # be recorded as static scoring - a lesson claiming a
        # "sandboxed subprocess run" would write false evidence into
        # Athena's evidence-gated memory.
        from athena import selfmod
        real_score_all = selfmod._score_all
        calls = {"n": 0}

        def flaky(source, suites):
            calls["n"] += 1
            if calls["n"] == 1:
                return real_score_all(source, suites)
            raise ValueError("boom")

        with mock.patch.object(selfmod, "_score_all", flaky):
            result = run_lab_cycle(self.subject, self.mem, heuristic_proposer)
        self.assertFalse(result.adopted)
        self.assertIn("static scoring", result.reason)
        self.assertEqual(self.subject.read_text(), ORIGINAL_SUBJECT)
        lessons = [l for l in self.mem.active() if "static scoring" in l.text]
        self.assertTrue(lessons)
        for lesson in lessons:
            self.assertIn("never executed", lesson.evidence)
            self.assertNotIn("sandbox", lesson.evidence)
            self.assertNotIn("subprocess", lesson.evidence)

    def test_semantic_baseline_is_hard(self):
        scores = run_subject(ORIGINAL_SUBJECT, "holdout", cases_list=SEMANTIC_CASES)
        self.assertLess(scores["rate"], 1.0)

    def test_external_proposer_candidate_adopted_across_suites(self):
        proposer = proposer_from_file(ROOT / "proposals" / "claude_semantic_v1.py")
        result = run_lab_cycle(self.subject, self.mem, proposer, suites=SUITES)
        self.assertTrue(result.adopted)
        for cases in (CASES, SEMANTIC_CASES):
            for split in ("train", "holdout"):
                s = run_subject(self.subject.read_text(), split, cases_list=cases)
                self.assertEqual(s["rate"], 1.0)

    def test_external_proposer_candidate_adopted_across_three_suites(self):
        # PROPOSE-2: starting from the v0.3.0 adopted subject (perfect on
        # main + semantic, weak on adversarial), the adversarial candidate
        # must be adopted by the three-suite gate and hold every split.
        from athena.evals_adversarial import ADVERSARIAL_CASES
        suites3 = {"main": CASES, "semantic": SEMANTIC_CASES,
                   "adversarial": ADVERSARIAL_CASES}
        self.subject.write_text(
            (ROOT / "proposals" / "claude_semantic_v1.py").read_text())
        proposer = proposer_from_file(
            ROOT / "proposals" / "claude_adversarial_v1.py")
        result = run_lab_cycle(self.subject, self.mem, proposer, suites=suites3)
        self.assertTrue(result.adopted, result.reason)
        for cases in (CASES, SEMANTIC_CASES, ADVERSARIAL_CASES):
            for split in ("train", "holdout"):
                s = run_subject(self.subject.read_text(), split, cases_list=cases)
                self.assertEqual(s["rate"], 1.0)

    def test_no_gain_candidate_is_rejected_by_three_suite_gate(self):
        # Resubmitting the current subject against the three-suite gate:
        # adversarial train failures exist, so the cycle runs, but a
        # candidate identical to the incumbent gains nothing and the
        # gate must refuse it (combined train must IMPROVE).
        from athena.evals_adversarial import ADVERSARIAL_CASES
        suites3 = {"main": CASES, "semantic": SEMANTIC_CASES,
                   "adversarial": ADVERSARIAL_CASES}
        current = (ROOT / "proposals" / "claude_semantic_v1.py").read_text()
        self.subject.write_text(current)
        result = run_lab_cycle(self.subject, self.mem,
                               lambda src, failures: src, suites=suites3)
        self.assertFalse(result.adopted)
        self.assertEqual(self.subject.read_text(), current)

    def test_candidate_breaking_main_suite_is_rejected(self):
        # Start from the subject the heuristic lab actually produced:
        # perfect on main, weak on semantic. A candidate with semantic
        # clusters but WITHOUT the main suite's finance keywords improves
        # semantic train yet regresses main - the gate must refuse it.
        strong_main = ORIGINAL_SUBJECT.replace(
            '"finance": ["invoice", "payment"]',
            '"finance": ["invoice", "payment", "issue", "refund", "customer", "paid", "twice"]',
        ).replace(
            '"code": ["bug", "test"]',
            '"code": ["bug", "test", "refactor", "parser", "crash"]',
        ).replace(
            '"ops": ["server", "deploy"]',
            '"ops": ["server", "deploy", "restart", "container", "check", "logs"]',
        )
        self.subject.write_text(strong_main)
        breaker = (ROOT / "proposals" / "claude_semantic_v1.py").read_text().replace(
            '"invoice", "payment", ', "")
        result = run_lab_cycle(self.subject, self.mem,
                               lambda src, failures: breaker, suites=SUITES)
        self.assertFalse(result.adopted)
        self.assertEqual(self.subject.read_text(), strong_main)

    def test_useless_candidate_is_rejected_by_scoreboard(self):
        original = self.subject.read_text()

        def lazy(source, failures):
            return "def classify(t):\n    return 'research'\n"

        result = run_lab_cycle(self.subject, self.mem, lazy)
        self.assertFalse(result.adopted)
        self.assertEqual(self.subject.read_text(), original)

    # ---- frontier rule (semantic-hard) ----

    def _memoriser(self):
        """Subject that memorises every failing hard-TRAIN task's words:
        14/14 hard train, 0/6 hard holdout (the suite is keyword-free)."""
        s = ORIGINAL_SUBJECT
        s = s.replace('"finance": ["invoice", "payment"]',
                      '"finance": ["invoice", "payment", "cfo", "earnings", '
                      '"ledger", "settlement", "overpaid"]')
        s = s.replace('"code": ["bug", "test"]',
                      '"code": ["bug", "test", "red", "broke", "conflict", "stuck"]')
        s = s.replace('"ops": ["server", "deploy"]',
                      '"ops": ["server", "deploy", "nonstop", "degraded", "pager"]')
        self.assertEqual(run_subject(s, "train", cases_list=HARD_CASES)["passed"], 14)
        self.assertEqual(run_subject(s, "holdout", cases_list=HARD_CASES)["passed"], 0)
        return s

    def test_live_baseline_scores_below_perfect_on_hard_suite(self):
        # The live baseline gets 3/14 train and 0/6 holdout on the hard
        # suite - a real frontier, not a saturated one.
        live = (ROOT / "lab" / "subject.py").read_text()
        self.assertLess(run_subject(live, "holdout", cases_list=HARD_CASES)["rate"], 1.0)

    def test_memoriser_with_hard_train_gain_but_no_holdout_is_rejected(self):
        memorised = self._memoriser()
        result = run_lab_cycle(
            self.subject, self.mem, lambda src, f: memorised,
            suites={"main": CASES, "semantic": SEMANTIC_CASES, "semantic-hard": HARD_CASES})
        self.assertFalse(result.adopted)
        self.assertIn("frontier", result.reason)
        self.assertEqual(self.subject.read_text(), ORIGINAL_SUBJECT)
        self.assertTrue(any("frontier" in l.text for l in self.mem.active()))

    def test_candidate_without_hard_gain_still_adopted(self):
        # Frontier rule must not block ordinary improvements that touch
        # only the main suite: 'refund' and 'parser' are each a true
        # train gain (they appear in no holdout task of any suite).
        original = self.subject.read_text()
        fixer = original.replace('"finance": ["invoice", "payment"]',
                                 '"finance": ["invoice", "payment", "refund"]')
        fixer = fixer.replace('"code": ["bug", "test"]',
                              '"code": ["bug", "test", "parser"]')
        result = run_lab_cycle(
            self.subject, self.mem, lambda src, f: fixer,
            suites={"main": CASES, "semantic": SEMANTIC_CASES, "semantic-hard": HARD_CASES})
        self.assertTrue(result.adopted)

    def test_generaliser_with_hard_holdout_gain_is_adopted(self):
        # A candidate that genuinely generalises - hard train AND hard
        # holdout move - is exactly what the gate must accept.
        original = self.subject.read_text()
        generaliser = original.replace('"finance": ["invoice", "payment"]',
                                       '"finance": ["invoice", "payment", "interest"]')
        generaliser = generaliser.replace('"ops": ["server", "deploy"]',
                                          '"ops": ["server", "deploy", "latency"]')
        self.assertGreater(
            run_subject(generaliser, "holdout", cases_list=HARD_CASES)["passed"],
            run_subject(original, "holdout", cases_list=HARD_CASES)["passed"])
        result = run_lab_cycle(
            self.subject, self.mem, lambda src, f: generaliser,
            suites={"main": CASES, "semantic": SEMANTIC_CASES, "semantic-hard": HARD_CASES})
        self.assertTrue(result.adopted)
        self.assertEqual(
            run_subject(self.subject.read_text(), "holdout", cases_list=HARD_CASES)["passed"], 2)


    # ---- triage in the gate (PROPOSE-4) ----

    def test_gate_suites_include_triage(self):
        # PROPOSE-4: the GROW-3 triage suite enters the lab gate with the
        # standard rule; the gate now spans five suites.
        self.assertEqual(set(GATE_SUITES),
                         {"main", "semantic", "adversarial",
                          "semantic-hard", "triage"})

    def test_live_triage_train_solved_holdout_still_open(self):
        # PROPOSE-4 + PROPOSE-5 solved triage train (observed 12/12 on
        # 2026-11-18); the holdout is the remaining live frontier
        # (observed 2/8), so the gate still has real work to judge.
        live = (ROOT / "lab" / "subject.py").read_text()
        self.assertEqual(run_subject(live, "train", cases_list=TRIAGE_CASES)["rate"], 1.0)
        self.assertLess(run_subject(live, "holdout", cases_list=TRIAGE_CASES)["rate"], 1.0)

    def test_triage_fixing_candidate_is_adopted_by_gate(self):
        # General route vocabulary (payout/payroll/website/disk/interview)
        # lifts triage train with no split of any suite regressing - the
        # five-suite gate must adopt it (observed 4/12 -> 8/12 on
        # 2026-11-18 against claude_adversarial_v1).
        from athena.evals_adversarial import ADVERSARIAL_CASES
        live = (ROOT / "lab" / "subject.py").read_text()
        for name, cases in (("main", CASES), ("semantic", SEMANTIC_CASES),
                            ("adversarial", ADVERSARIAL_CASES)):
            for split in ("train", "holdout"):
                self.assertEqual(run_subject(live, split, cases_list=cases)["rate"], 1.0)
        # Replay the historical adoption from the immutable proposal
        # files (the live subject already contains these words since
        # PROPOSE-4/PROPOSE-5, so string surgery on it gains nothing):
        # base is the pre-triage subject, candidate is local_triage_v1.
        base = (ROOT / "proposals" / "claude_adversarial_v1.py").read_text()
        candidate = (ROOT / "proposals" / "local_triage_v1.py").read_text()
        self.assertNotEqual(candidate, base)
        before = run_subject(base, "train", cases_list=TRIAGE_CASES)["passed"]
        self.subject.write_text(base)
        result = run_lab_cycle(self.subject, self.mem,
                               lambda src, failures: candidate,
                               suites=GATE_SUITES)
        self.assertTrue(result.adopted, result.reason)
        self.assertGreater(
            run_subject(self.subject.read_text(), "train",
                        cases_list=TRIAGE_CASES)["passed"], before)


if __name__ == "__main__":
    unittest.main()
