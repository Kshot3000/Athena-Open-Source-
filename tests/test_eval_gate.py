"""Unit tests for scripts/eval_gate.py (DEV-EDITION-1 fix round).

The gate exists because `athena eval*` exits 0 after printing any
score, including a bad one (Sol's verification finding 2). These
tests pin the parser and the regression rule, including the
low-score-with-clean-exit case the PowerShell cycles must refuse.
"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import eval_gate  # noqa: E402

MAIN_OUT = "Athena eval\ntrain: 12/12 (100%)\nholdout: 8/8 (100%)\n"
LOW_OUT = "Athena eval\ntrain: 9/12 (75%)\nholdout: 8/8 (100%)\n"


class ParseTests(unittest.TestCase):
    def test_parse_scores_namespaces_by_suite(self):
        scores = eval_gate.parse_scores("main", MAIN_OUT)
        self.assertEqual(scores, {"main:train": [12, 12], "main:holdout": [8, 8]})

    def test_parse_ignores_non_score_lines(self):
        self.assertEqual(eval_gate.parse_scores("main", "no scores here\n"), {})


class RegressionTests(unittest.TestCase):
    base = {"main:train": [12, 12], "main:holdout": [8, 8]}

    def test_identical_scores_pass(self):
        self.assertEqual(eval_gate.regressions(self.base, dict(self.base)), [])

    def test_low_score_with_clean_exit_is_a_regression(self):
        cand = eval_gate.parse_scores("main", LOW_OUT)
        cand = {**cand, "main:holdout": [8, 8]}
        problems = eval_gate.regressions(self.base, cand)
        self.assertTrue(any("main:train" in p for p in problems), problems)

    def test_missing_split_is_a_regression(self):
        problems = eval_gate.regressions(self.base, {"main:train": [12, 12]})
        self.assertTrue(any("missing" in p for p in problems))

    def test_grown_suite_is_a_scoreboard_change(self):
        cand = {"main:train": [14, 14], "main:holdout": [8, 8]}
        problems = eval_gate.regressions(self.base, cand)
        self.assertTrue(any("scoreboard changed" in p for p in problems), problems)

    def test_shrinking_denominator_is_a_scoreboard_change(self):
        # Sol's re-verification probe: 9/12 -> 9/9 was accepted by
        # the first gate because failures did not grow. Discarding
        # cases must never read as holding the line.
        base = {"main:train": [9, 12]}
        cand = {"main:train": [9, 9]}
        problems = eval_gate.regressions(base, cand)
        self.assertTrue(any("scoreboard changed" in p for p in problems), problems)

    def test_new_suite_must_be_clean(self):
        cand = {**self.base, "security:train": [16, 17]}
        problems = eval_gate.regressions(self.base, cand)
        self.assertTrue(any("security:train" in p for p in problems), problems)


class ContractValidationTests(unittest.TestCase):
    def test_duplicate_label_in_one_suite_is_refused(self):
        with self.assertRaises(ValueError):
            eval_gate.parse_scores("main", "train: 1/2 (50%)\ntrain: 2/2 (100%)\n")

    def test_impossible_pair_is_refused(self):
        scores = {k: [0, t] for k, t in eval_gate.EXPECTED_SPLITS.items()}
        scores["main:train"] = [13, 12]
        with self.assertRaises(ValueError):
            eval_gate.validate_snapshot(scores)

    def test_changed_total_is_refused(self):
        scores = {k: [t, t] for k, t in eval_gate.EXPECTED_SPLITS.items()}
        scores["main:train"] = [9, 9]
        with self.assertRaises(ValueError):
            eval_gate.validate_snapshot(scores)

    def test_live_contract_shape_validates(self):
        scores = {k: [t, t] for k, t in eval_gate.EXPECTED_SPLITS.items()}
        eval_gate.validate_snapshot(scores)  # must not raise


class RunSuitesTests(unittest.TestCase):
    def test_suite_failure_raises(self):
        class Proc:
            returncode = 1
            stdout = ""
        with self.assertRaises(RuntimeError):
            eval_gate.run_suites(Path("."), runner=lambda *a, **k: Proc())

    def test_unparseable_suite_raises(self):
        class Proc:
            returncode = 0
            stdout = "nothing parseable"
        with self.assertRaises(RuntimeError):
            eval_gate.run_suites(Path("."), runner=lambda *a, **k: Proc())

    def test_suite_timeout_is_infrastructure_not_a_crash(self):
        # Sol REVERIFY-4: TimeoutExpired must normalize to
        # RuntimeError so the CLI maps it to exit 2.
        import subprocess as sp

        def timing_out(*a, **k):
            raise sp.TimeoutExpired(cmd="athena", timeout=1200)

        with self.assertRaises(RuntimeError):
            eval_gate.run_suites(Path("."), runner=timing_out)


class CliExitCodeTests(unittest.TestCase):
    """The public CLI contract (Sol REVERIFY-4): exit 1 only for a
    completed comparison that found a regression; every failure
    to complete the comparison is exit 2."""

    def _snapshot_file(self, scores):
        handle = tempfile.NamedTemporaryFile(
            "w", suffix=".json", delete=False, encoding="utf-8")
        json.dump(scores, handle)
        handle.close()
        self.addCleanup(lambda: Path(handle.name).unlink(missing_ok=True))
        return handle.name

    def _full_scores(self, passed_delta=0):
        return {key: [total + passed_delta if key == "main:train" else total, total]
                for key, total in eval_gate.EXPECTED_SPLITS.items()}

    def test_valid_lower_score_is_exit_1(self):
        baseline = self._snapshot_file(self._full_scores())
        candidate = self._snapshot_file(self._full_scores(passed_delta=-1))
        self.assertEqual(
            eval_gate.main(["compare", "--baseline", baseline,
                            "--candidate", candidate]), 1)

    def test_equal_scores_are_exit_0(self):
        baseline = self._snapshot_file(self._full_scores())
        candidate = self._snapshot_file(self._full_scores())
        self.assertEqual(
            eval_gate.main(["compare", "--baseline", baseline,
                            "--candidate", candidate]), 0)

    def test_unreadable_baseline_is_exit_2(self):
        candidate = self._snapshot_file(self._full_scores())
        self.assertEqual(
            eval_gate.main(["compare", "--baseline", "/nonexistent/x.json",
                            "--candidate", candidate]), 2)

    def test_wrong_type_score_is_exit_2_not_1(self):
        scores = self._full_scores()
        scores["main:train"] = ["twelve", 12]
        baseline = self._snapshot_file(scores)
        candidate = self._snapshot_file(self._full_scores())
        self.assertEqual(
            eval_gate.main(["compare", "--baseline", baseline,
                            "--candidate", candidate]), 2)

    def test_boolean_score_is_exit_2(self):
        scores = self._full_scores()
        scores["main:train"] = [True, 12]
        baseline = self._snapshot_file(scores)
        candidate = self._snapshot_file(self._full_scores())
        self.assertEqual(
            eval_gate.main(["compare", "--baseline", baseline,
                            "--candidate", candidate]), 2)


def _outputs(security_train=(19, 19)):
    passed, total = security_train
    return {
        "eval": MAIN_OUT,
        "eval-semantic": "semantic/train: 12/12 (100%)\nsemantic/holdout: 8/8 (100%)\n",
        "eval-adversarial": "adversarial/train: 12/12 (100%)\nadversarial/holdout: 8/8 (100%)\n",
        "eval-security": (
            f"security/train: {passed}/{total} (100%)\n"
            "security/holdout: 16/16 (100%)\n"
            "security-output/train: 18/18 (100%)\n"
            "security-output/holdout: 14/14 (100%)\n"),
    }


def _fake_runner(outputs):
    class Proc:
        returncode = 0

        def __init__(self, stdout):
            self.stdout = stdout

    def runner(cmd, **kwargs):
        return Proc(outputs[cmd[-1]])

    return runner


class CollectScoresTests(unittest.TestCase):
    def test_collect_accepts_grown_totals_that_run_suites_refuses(self):
        # The deadlock shape: suites emit MORE cases than this
        # gate's frozen contract knows (a reviewed bump landed in
        # the candidate first). collect_scores must surface the
        # scores so judge_check can rule on them; run_suites keeps
        # the strict contract for snapshots.
        runner = _fake_runner(_outputs(security_train=(21, 21)))
        scores = eval_gate.collect_scores(Path("."), runner=runner)
        self.assertEqual(scores["security:security/train"], [21, 21])
        with self.assertRaises(ValueError):
            eval_gate.run_suites(Path("."), runner=runner)

    def test_collect_still_refuses_a_missing_split(self):
        outputs = _outputs()
        outputs["eval-security"] = "security/train: 19/19 (100%)\n"
        with self.assertRaises(ValueError):
            eval_gate.collect_scores(Path("."), runner=_fake_runner(outputs))


class DeclaredContractTests(unittest.TestCase):
    def _repo(self, body):
        root = Path(tempfile.mkdtemp())
        self.addCleanup(lambda: __import__("shutil").rmtree(root, ignore_errors=True))
        (root / "scripts").mkdir()
        (root / "scripts" / "eval_gate.py").write_text(body, encoding="utf-8")
        return root

    def test_literal_contract_is_read_as_data(self):
        repo = self._repo("EXPECTED_SPLITS = {'main:train': 12}\n")
        self.assertEqual(eval_gate.load_declared_contract(repo), {"main:train": 12})

    def test_missing_file_declares_nothing(self):
        root = Path(tempfile.mkdtemp())
        self.addCleanup(lambda: __import__("shutil").rmtree(root, ignore_errors=True))
        self.assertIsNone(eval_gate.load_declared_contract(root))

    def test_non_literal_contract_declares_nothing(self):
        repo = self._repo("EXPECTED_SPLITS = dict(main=1)\n")
        self.assertIsNone(eval_gate.load_declared_contract(repo))


class JudgeCheckTests(unittest.TestCase):
    """DEV-CYCLE-GATE-DEADLOCK-1: a reviewed contract bump must
    cross; every unsanctioned shape change must still refuse."""

    def setUp(self):
        self.baseline = {k: [t, t] for k, t in eval_gate.EXPECTED_SPLITS.items()}
        self.declared = dict(eval_gate.EXPECTED_SPLITS)

    def _bumped(self, key="security:security/train", passed=21, total=21):
        cand = {k: list(v) for k, v in self.baseline.items()}
        cand[key] = [passed, total]
        declared = dict(self.declared)
        declared[key] = total
        return cand, declared

    def test_same_totals_use_the_strict_rule(self):
        cand = {k: list(v) for k, v in self.baseline.items()}
        cand["main:train"] = [11, 12]
        problems = eval_gate.judge_check(self.baseline, cand, None)
        self.assertTrue(any("lost passes" in p for p in problems), problems)

    def test_declared_add_only_bump_passes(self):
        cand, declared = self._bumped()
        self.assertEqual(eval_gate.judge_check(self.baseline, cand, declared), [])

    def test_undeclared_bump_is_refused(self):
        cand, _ = self._bumped()
        with self.assertRaises(ValueError):
            eval_gate.judge_check(self.baseline, cand, None)

    def test_declared_mismatch_is_refused(self):
        cand, _ = self._bumped()
        with self.assertRaises(ValueError):
            eval_gate.judge_check(self.baseline, cand, dict(self.declared))

    def test_bump_with_a_failing_new_case_is_a_regression(self):
        cand, declared = self._bumped(passed=20, total=21)
        problems = eval_gate.judge_check(self.baseline, cand, declared)
        self.assertTrue(any("failures grew" in p for p in problems), problems)

    def test_bump_cannot_smuggle_a_shrinking_split(self):
        cand, declared = self._bumped()
        cand["main:holdout"] = [8, 8]
        cand["main:train"] = [11, 11]
        declared["main:train"] = 11
        problems = eval_gate.judge_check(self.baseline, cand, declared)
        self.assertTrue(any("shrank" in p for p in problems), problems)

    def test_bump_cannot_smuggle_lost_passes(self):
        cand, declared = self._bumped()
        cand["main:train"] = [11, 12]
        problems = eval_gate.judge_check(self.baseline, cand, declared)
        self.assertTrue(any("lost passes" in p for p in problems), problems)


if __name__ == "__main__":
    unittest.main()
