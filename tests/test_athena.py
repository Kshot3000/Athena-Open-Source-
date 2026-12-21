import tempfile
import unittest
from pathlib import Path

from athena.evals import evaluate_all
from athena.improver import run_cycle, run_until_stable
from athena.memory import Lesson, Memory
from athena.playbook import Playbook


class MemoryTests(unittest.TestCase):
    def setUp(self):
        self.mem = Memory(Path(tempfile.mkdtemp()) / "lessons.jsonl")

    def test_verified_lesson_requires_evidence(self):
        with self.assertRaises(ValueError):
            Lesson(text="x", evidence="")

    def test_learn_and_recall(self):
        self.mem.learn("invoice tasks route to finance", evidence="eval 9/10")
        hits = self.mem.recall("send an invoice")
        self.assertEqual(len(hits), 1)

    def test_superseded_lesson_leaves_active(self):
        self.mem.learn("old rule", evidence="e1")
        self.mem.learn("new rule", evidence="e2", supersedes="old rule")
        self.assertEqual([l.text for l in self.mem.active()], ["new rule"])


    def test_refuting_lesson_removes_it_from_active_recall(self):
        self.mem.learn("invoice tasks route to finance", evidence="eval 9/10")
        self.assertEqual(len(self.mem.recall("invoice")), 1)
        self.mem.refute("invoice tasks route to finance", evidence="verified failure on invoice case")
        self.assertEqual(self.mem.active(), [])
        self.assertEqual(self.mem.recall("invoice"), [])
        self.assertEqual(len(self.mem._read_all()), 2)  # audit trail retained

    def test_hypothesis_cannot_supersede_verified_lesson(self):
        self.mem.learn("known safe rule", evidence="reproduced test")
        self.mem.learn("speculative new rule", evidence="", status="hypothesis",
                       supersedes="known safe rule")
        self.assertEqual([l.text for l in self.mem.active()], ["known safe rule"])

    def test_refuted_lesson_can_be_reverified(self):
        self.mem.learn("invoice routing is correct", evidence="first test")
        self.mem.refute("invoice routing is correct", evidence="later failed test")
        self.mem.learn("invoice routing is correct", evidence="new passing test")
        self.assertEqual([l.evidence for l in self.mem.active()], ["new passing test"])

    def test_refutations_require_evidence(self):
        with self.assertRaises(ValueError):
            self.mem.refute("invoice routing is correct", evidence="  ")


class ImprovementTests(unittest.TestCase):
    def setUp(self):
        self.mem = Memory(Path(tempfile.mkdtemp()) / "lessons.jsonl")
        self.pb = Playbook()

    def test_baseline_is_imperfect(self):
        scores = evaluate_all(self.pb)
        self.assertLess(scores["train"].rate, 1.0)

    def test_cycles_improve_without_holdout_regression(self):
        results = run_until_stable(self.pb, self.mem)
        self.assertTrue(any(r.adopted for r in results))
        scores = evaluate_all(self.pb)
        self.assertEqual(scores["train"].rate, 1.0)
        self.assertGreaterEqual(scores["holdout"].rate, 0.8)

    def test_stable_playbook_stops(self):
        run_until_stable(self.pb, self.mem)
        result = run_cycle(self.pb, self.mem)
        self.assertFalse(result.adopted)

    def test_every_cycle_leaves_a_lesson_with_evidence(self):
        run_until_stable(self.pb, self.mem)
        self.assertTrue(self.mem.active())
        for lesson in self.mem.active():
            self.assertTrue(lesson.evidence)


class HardSuiteTests(unittest.TestCase):
    def setUp(self):
        from athena.evals_semantic_hard import HARD_CASES, hard_train, hard_holdout
        from athena.selfmod import run_subject
        self.HARD_CASES = HARD_CASES

    def test_suite_shape(self):
        self.assertEqual(len(self.HARD_CASES), 20)
        from athena.evals_semantic_hard import hard_train, hard_holdout
        self.assertEqual(len(hard_train()), 14)
        self.assertEqual(len(hard_holdout()), 6)
        routes = {c.expected_route for c in self.HARD_CASES}
        self.assertEqual(routes, {"finance", "code", "research", "ops"})

    def test_no_task_contains_any_route_keyword(self):
        """The frontier is keyword-free by construction: a keyword-based
        proposer cannot score this suite, whatever keywords it learns."""
        from athena.static_subject import parse_subject
        subject_path = Path(__file__).resolve().parent.parent / "lab" / "subject.py"
        subject = parse_subject(subject_path.read_text())
        leaks = [
            (c.task, word)
            for c in self.HARD_CASES
            for word in {w for words in subject.keywords.values() for w in words}
            if word in c.task.lower()
        ]
        self.assertEqual(leaks, [], f"hard-suite tasks contain subject keywords: {leaks}")

    def test_frontier_is_real(self):
        """While the hard suite is unsaturated, it must score below 100% on
        at least one split -- that is the improvement loop's live frontier."""
        from athena.selfmod import run_subject
        subject_path = Path(__file__).resolve().parent.parent / "lab" / "subject.py"
        source = subject_path.read_text()
        rates = [
            run_subject(source, split, cases_list=self.HARD_CASES)["rate"]
            for split in ("train", "holdout")
        ]
        self.assertTrue(
            min(rates) < 1.0,
            "hard suite is saturated -- grow it: this test guards the frontier",
        )


if __name__ == "__main__":
    unittest.main()
