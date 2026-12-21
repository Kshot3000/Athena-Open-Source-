"""CLI-UNKNOWN-1: a command must not silently ignore arguments
outside its documented shape.

Observed 2026-11-19 in a scratch copy: cli.py dispatched on the
command name and never looked at the rest of argv, so unknown
arguments were dropped at exit 0:

  - `lab --bogus` and `lab extra` ran the heuristic lab cycles -
    and a typo'd `lab --candidat <file>` did the same instead of
    scoring the candidate. The plain lab path can ADOPT, writing
    lab/subject.py and a lesson, so the typo silently ran a
    different, side-effecting mode (the CLI-DEMO-1 failure shape,
    one surface over).
  - `eval-model <id> --bogus`, `eval-model-security <id> extra`
    and `eval-codefix --bogus` proceeded with the flag dropped;
    `eval-codefix --case <id>` alone dropped the flag and ran the
    full scoring.
  - `seal` / `seal-verify` ignored extra trailing args, and
    `council show extra` printed the board.
  - Every no-argument command (eval, the eval-* suites,
    eval-security, eval-sealed-r1, improve, security, models,
    lessons) ignored extras at exit 0.

The CLI-ARGS-1 rule applies, extended from missing/invalid values
to unknown tokens: validate the argument shape at the CLI surface
BEFORE any work runs (usage line + return 2); library APIs are
unchanged. `demo` and `security-screen` take free text - their
arguments ARE the text - and are deliberately out of scope.
"""
import contextlib
import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.selfmod import LabResult

REAL_ROOT = Path(__file__).resolve().parent.parent


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


def _run(argv, **patches):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue()


class LabUnknownArgsTests(unittest.TestCase):
    def _run_lab(self, argv):
        calls = []

        def fake_cycle(subject, memory, proposer, suites=None):
            calls.append(suites)
            return LabResult(False, "pinned fake - not adopted", {}, {})

        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch("athena.selfmod.run_lab_cycle", fake_cycle):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue(), calls

    def assert_lab_rejected(self, argv):
        rc, out, calls = self._run_lab(argv)
        self.assertEqual(rc, 2, f"{argv} -> rc {rc}, out: {out!r}")
        self.assertIn("usage:", out)
        self.assertEqual(calls, [], "lab cycle ran on a usage error")

    def test_lab_unknown_flag(self):
        self.assert_lab_rejected(["lab", "--bogus"])

    def test_lab_typoed_candidate_flag_does_not_run_heuristic(self):
        self.assert_lab_rejected(["lab", "--candidat", "cand.py"])

    def test_lab_extra_positional(self):
        self.assert_lab_rejected(["lab", "extra"])

    def test_lab_candidate_with_extra_arg(self):
        self.assert_lab_rejected(
            ["lab", "--candidate", "cand.py", "extra"])

    def test_plain_lab_still_runs(self):
        rc, out, calls = self._run_lab(["lab"])
        self.assertEqual(rc, 0)
        self.assertEqual(len(calls), 1)


class _OkProvider:
    name = "stub-model"
    model = "Stub-1"
    available = True
    timeout = 60.0

    def complete(self, messages, system=None):
        return "ok"


def _score_stub(*_args, **_kw):
    return {"passed": 0, "total": 0, "rate": 0.0, "seconds": 0,
            "failures": []}


class EvalModelUnknownArgsTests(unittest.TestCase):
    def _run_eval_model(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch("athena.model_eval.resolve_provider",
                           return_value=_OkProvider()) as resolve, \
                mock.patch("athena.model_eval.score_provider",
                           side_effect=_score_stub) as sp, \
                mock.patch("athena.model_eval.score_codefix",
                           side_effect=_score_stub) as sc:
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue(), resolve, sp, sc

    def assert_rejected_before_battery(self, argv):
        rc, out, resolve, sp, sc = self._run_eval_model(argv)
        self.assertEqual(rc, 2, f"{argv} -> rc {rc}, out: {out!r}")
        self.assertIn("usage:", out)
        resolve.assert_not_called()
        sp.assert_not_called()
        sc.assert_not_called()

    def test_eval_model_unknown_flag(self):
        self.assert_rejected_before_battery(
            ["eval-model", "stub-model", "--bogus"])

    def test_eval_model_extra_positional(self):
        self.assert_rejected_before_battery(
            ["eval-model", "stub-model", "extra"])

    def test_eval_model_unknown_after_valid_suite(self):
        self.assert_rejected_before_battery(
            ["eval-model", "stub-model", "--suite", "main", "--bogus"])

    def test_eval_model_valid_suite_still_runs(self):
        rc, out, resolve, sp, sc = self._run_eval_model(
            ["eval-model", "stub-model", "--suite", "triage"])
        self.assertEqual(rc, 0)
        self.assertTrue(sp.called)
        sc.assert_not_called()


class EvalModelSecurityUnknownArgsTests(unittest.TestCase):
    def _run_security(self, argv):
        buf = io.StringIO()

        def fake_score(provider, split=None):
            return {"model": "stub-model", "pack": "aegis-1",
                    "split": split, "totals": {}, "results": []}

        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch("athena.model_eval.resolve_provider",
                           return_value=_OkProvider()) as resolve, \
                mock.patch("athena.model_security.score_model_security",
                           side_effect=fake_score) as scorer:
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue(), resolve, scorer

    def test_unknown_flag_rejected_before_battery(self):
        rc, out, resolve, scorer = self._run_security(
            ["eval-model-security", "stub-model", "--bogus"])
        self.assertEqual(rc, 2)
        self.assertIn("usage:", out)
        resolve.assert_not_called()
        scorer.assert_not_called()

    def test_extra_positional_rejected_before_battery(self):
        rc, out, resolve, scorer = self._run_security(
            ["eval-model-security", "stub-model", "--split", "train",
             "extra"])
        self.assertEqual(rc, 2)
        resolve.assert_not_called()
        scorer.assert_not_called()

    def test_valid_split_still_runs(self):
        rc, out, resolve, scorer = self._run_security(
            ["eval-model-security", "stub-model", "--split", "train"])
        self.assertEqual(rc, 0)
        self.assertTrue(scorer.called)


class EvalCodefixUnknownArgsTests(unittest.TestCase):
    def assert_usage_error(self, argv):
        rc, out = _run(argv)
        self.assertEqual(rc, 2, f"{argv} -> rc {rc}, out: {out!r}")
        self.assertIn("usage:", out)

    def test_unknown_flag(self):
        self.assert_usage_error(["eval-codefix", "--bogus"])

    def test_extra_positional(self):
        self.assert_usage_error(["eval-codefix", "extra"])

    def test_case_without_candidate_is_not_dropped(self):
        self.assert_usage_error(
            ["eval-codefix", "--case", "discount-permille"])

    def test_candidate_pair_with_extra_arg(self):
        self.assert_usage_error(
            ["eval-codefix", "--candidate", "x.py", "--case",
             "discount-permille", "extra"])


class SealUnknownArgsTests(unittest.TestCase):
    def test_seal_extra_arg(self):
        rc, out = _run(["seal", "h.json", "local", "3", "m.json",
                        "extra"])
        self.assertEqual(rc, 2)
        self.assertIn("usage:", out)

    def test_seal_verify_extra_arg(self):
        rc, out = _run(["seal-verify", "m.json", "h.json", "extra"])
        self.assertEqual(rc, 2)
        self.assertIn("usage:", out)


class NoArgCommandTests(unittest.TestCase):
    def assert_usage_error(self, argv):
        rc, out = _run(argv)
        self.assertEqual(rc, 2, f"{argv} -> rc {rc}, out: {out!r}")
        self.assertIn("usage:", out)

    def test_no_arg_commands_reject_extras(self):
        for cmd in ("eval", "improve", "eval-semantic",
                    "eval-adversarial", "eval-triage",
                    "eval-semantic-hard", "eval-sealed-r1",
                    "eval-security", "security", "models", "lessons"):
            with self.subTest(cmd=cmd):
                self.assert_usage_error([cmd, "extra"])

    def test_models_without_args_still_runs(self):
        rc, out = _run(["models"])
        self.assertEqual(rc, 0)
        self.assertIn("MODEL REGISTRY", out)

    def test_security_without_args_still_runs(self):
        rc, out = _run(["security"])
        self.assertEqual(rc, 0)
        self.assertIn("Aegis", out)


class CouncilShowUnknownArgsTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "council").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        (self.root / "council" / "submissions.jsonl").write_text("")
        self.board_path = self.root / "council" / "board.json"
        self.board_before = self.board_path.read_bytes()

    def tearDown(self):
        self._tmp.cleanup()

    def _run_council(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch.object(cli, "ROOT", self.root):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_show_with_extra_arg_is_a_usage_error(self):
        rc, out = self._run_council(["council", "show", "extra"])
        self.assertEqual(rc, 2)
        self.assertIn("usage:", out)
        self.assertEqual(self.board_path.read_bytes(), self.board_before)

    def test_show_without_extra_still_runs(self):
        rc, out = self._run_council(["council", "show"])
        self.assertEqual(rc, 0)
        self.assertIn("BOARD", out)


if __name__ == "__main__":
    unittest.main()
