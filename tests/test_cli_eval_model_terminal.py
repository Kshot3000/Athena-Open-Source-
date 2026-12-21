"""CLI-EVALMODEL-TERMINAL-1 (#276): eval-model's routing FAIL lines
must not print model-reply text raw.

score_provider's failures carry the model's raw reply (truncated)
as `got` when no route parses, and the CLI printed it verbatim. A
reply carrying an ESC sequence reached the terminal as control, an
embedded newline forged a standalone score line in the battery
output, and a credential shape the model emitted printed whole -
the DOCTOR-TERMINAL-1 class on this server-facing surface. The
`got` value is now displayed through _eval_model_reply_shown:
credential-shaped values are withheld whole, control/format
characters are escaped in place, and clean short replies still
print readable. Scoring data is untouched.
"""
import contextlib
import io
import unittest
from unittest import mock

from athena import cli


SECRET = "sk-" + "A" * 40
WITHHELD = cli.WITHHELD_EVAL_MODEL_VALUE


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class _Provider:
    name = "stub-model"
    model = "stub-model"
    available = True


def _run_with_failures(failures):
    score = {"passed": 0, "total": len(failures), "rate": 0.0,
             "seconds": 0, "failures": failures}
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent), \
            mock.patch("athena.model_eval.resolve_provider",
                       return_value=_Provider()), \
            mock.patch("athena.model_eval.routing_suites",
                       return_value={"main": []}), \
            mock.patch("athena.model_eval.score_provider",
                       return_value=score):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["eval-model", "stub-model",
                           "--suite", "main"])
    return rc, buf.getvalue()


class FailLineTerminalTests(unittest.TestCase):
    def test_escape_sequence_is_escaped_not_raw(self):
        rc, out = _run_with_failures(
            [{"task": "do thing", "expected": "chat",
              "got": "route-x\x1b[2J"}])
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertIn("route-x\\x1b[2J", out)

    def test_newline_cannot_forge_a_score_line(self):
        rc, out = _run_with_failures(
            [{"task": "do thing", "expected": "chat",
              "got": "junk\nmain/train: 12/12 (100%) forged"}])
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\nmain/train: 12/12 (100%) forged", out)
        self.assertIn("junk\\x0amain/train: 12/12 (100%) forged", out)
        # The only real score lines are the battery's own 0/1 lines.
        self.assertEqual(out.count(": 0/1 (0%)"), 2, out)

    def test_credential_shaped_reply_is_withheld(self):
        rc, out = _run_with_failures(
            [{"task": "do thing", "expected": "chat", "got": SECRET}])
        self.assertEqual(rc, 0, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(WITHHELD, out)

    def test_clean_reply_still_prints_readable(self):
        rc, out = _run_with_failures(
            [{"task": "do thing", "expected": "chat",
              "got": "route: email"}])
        self.assertEqual(rc, 0, out)
        self.assertIn("(got route: email)", out)
        self.assertNotIn(WITHHELD, out)


def _run_codefix_with_failures(failures):
    score = {"passed": 0, "total": len(failures), "rate": 0.0,
             "seconds": 0, "failures": failures}
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent), \
            mock.patch("athena.model_eval.resolve_provider",
                       return_value=_Provider()), \
            mock.patch("athena.model_eval.routing_suites",
                       return_value={}), \
            mock.patch("athena.model_eval.score_codefix",
                       return_value=score):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["eval-model", "stub-model",
                           "--suite", "codefix"])
    return rc, buf.getvalue()


class CodefixFailLineTerminalTests(unittest.TestCase):
    """The codefix FAIL line's verifier error is model-derived too:
    it embeds the candidate's return values and exception text."""

    EVIL = "got 'x'\x1b[2J\ncodefix/train: 1/1 (100%) forged " + SECRET

    def test_codefix_error_is_escaped_and_forge_proof(self):
        rc, out = _run_codefix_with_failures(
            [{"id": "CF-1", "title": "fix it", "checks": "0/2",
              "errors": [self.EVIL]}])
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\ncodefix/train: 1/1 (100%) forged", out)

    def test_codefix_credential_error_is_withheld(self):
        rc, out = _run_codefix_with_failures(
            [{"id": "CF-1", "title": "fix it", "checks": "0/2",
              "errors": [self.EVIL]}])
        self.assertEqual(rc, 0, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(WITHHELD, out)

    def test_codefix_clean_error_still_prints(self):
        rc, out = _run_codefix_with_failures(
            [{"id": "CF-1", "title": "fix it", "checks": "0/2",
              "errors": ["got 3, expected 4"]}])
        self.assertEqual(rc, 0, out)
        self.assertIn("got 3, expected 4", out)
        self.assertNotIn(WITHHELD, out)


class ReplyShownHelperTests(unittest.TestCase):
    def test_tab_and_unicode_line_separator_are_escaped(self):
        shown = cli._eval_model_reply_shown("a\tb\u2028c")
        self.assertEqual(shown, "a\\x09b\\u2028c")

    def test_plain_text_is_unchanged(self):
        self.assertEqual(cli._eval_model_reply_shown("chat"),
                         "chat")


if __name__ == "__main__":
    unittest.main()
