"""GROK-EVAL-INFRA-ERRORS-1: a dead or timed-out model server must not
be reported as a model score.

score_provider / score_codefix turn every provider exception into an
ordinary per-case failure (one bad call must not kill the battery), so a
server that dies mid-battery printed "0/N (0%)" exactly like a model that
answered wrong, and `eval-model` exited 0. The scorers now also count the
calls that raised (`errors`), the CLI names them, and a split with no
model answer at all makes eval-model exit 1 (fail closed).
"""
import contextlib
import io
import unittest
from unittest import mock

from athena import cli
from athena.evals import Case
from athena.model_eval import (answered, error_note, no_answers,
                               score_codefix, score_provider)

CASES = [Case("a", "finance", "train"), Case("b", "code", "train")]


class _Provider:
    name = "stub-model"
    model = "Stub-1"
    available = True
    timeout = 60.0

    def __init__(self, replies):
        self.replies = list(replies)

    def complete(self, messages, system=None):
        r = self.replies.pop(0)
        if isinstance(r, Exception):
            raise r
        return r


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class ErrorCountTests(unittest.TestCase):
    def test_routing_counts_raised_calls_only(self):
        p = _Provider([TimeoutError("read timed out"), "code"])
        r = score_provider(p, CASES, "train")
        self.assertEqual(r["errors"], 1)
        self.assertEqual(r["passed"], 1)
        self.assertEqual(answered(r), 1)
        self.assertEqual(len(r["failures"]), 1)  # still listed

    def test_wrong_answer_is_not_an_error(self):
        r = score_provider(_Provider(["ops", "ops"]), CASES, "train")
        self.assertEqual(r["errors"], 0)
        self.assertEqual(answered(r), 2)

    def test_codefix_counts_raised_calls(self):
        from athena.model_eval import codefix_cases
        case = [c for c in codefix_cases() if c.split == "train"][0]
        r = score_codefix(_Provider([ConnectionError("down")]), "train",
                          cases_list=[case])
        self.assertEqual(r["errors"], 1)
        self.assertEqual(answered(r), 0)

    def test_no_answers_only_when_every_call_raised(self):
        dead = score_provider(_Provider([OSError("x"), OSError("y")]),
                              CASES, "train")
        self.assertTrue(no_answers(dead))
        part = score_provider(_Provider([OSError("x"), "code"]),
                              CASES, "train")
        self.assertFalse(no_answers(part))
        empty = score_provider(_Provider([]), CASES, "holdout")
        self.assertFalse(no_answers(empty))  # nothing to answer

    def test_error_note_text(self):
        self.assertEqual(error_note({"errors": 0}), "")
        self.assertIn("1 provider error,", error_note({"errors": 1}))
        self.assertIn("3 provider errors", error_note({"errors": 3}))


class EvalModelCliTests(unittest.TestCase):
    def _run(self, provider):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch("athena.model_eval.resolve_provider",
                           return_value=provider), \
                mock.patch("athena.model_eval.routing_suites",
                           return_value={"main": CASES}), \
                contextlib.redirect_stdout(buf):
            rc = cli.main(["eval-model", "stub-model", "--suite", "main"])
        return rc, buf.getvalue()

    def test_dead_server_is_exit_1_not_a_zero_percent_score(self):
        rc, out = self._run(_Provider([OSError("refused")] * 2))
        self.assertEqual(rc, 1)
        self.assertIn("not model answers", out)
        self.assertIn("not scores", out)

    def test_partial_errors_are_named_but_still_scored(self):
        rc, out = self._run(_Provider([OSError("timeout"), "code",
                                       "finance", "code"]))
        self.assertEqual(rc, 0)
        self.assertIn("1 provider error", out)

    def test_clean_run_unchanged(self):
        rc, out = self._run(_Provider(["finance", "code", "finance", "code"]))
        self.assertEqual(rc, 0)
        self.assertNotIn("provider error", out)


if __name__ == "__main__":
    unittest.main()
