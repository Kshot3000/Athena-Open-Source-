"""CLI-MODEL-ID-SECRET-1 (#256): the unknown-model error must not
echo a credential-shaped model id supplied to eval-model /
eval-model-security.

#251 screened the unknown-argument echo, #247 candidate paths and
#253 the known slots (suite, split, case id, --json target), but the
model-id slot - the first positional of both eval commands - still
went verbatim into resolve_provider's RuntimeError, which both CLI
commands print at exit 1. resolve_provider now applies the
established scan_output treatment (_model_id_shown): a
credential-shaped id is withheld, a clean unknown id still names
itself so operators can fix typos, and placeholder values still
echo.
"""
import contextlib
import io
import unittest
from unittest import mock

from athena import cli
from athena import model_eval


SECRET = "sk-FAKE0FAKE1FAKE2FAKE3FAKE4"
ASSIGNMENT = f"password = {SECRET}"
TOKEN = "ghp_FAKE0FAKE1FAKE2FAKE3FAKE4FAKE5"
WITHHELD = model_eval.WITHHELD_MODEL_ID


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


def _run(argv):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue()


class ResolveProviderTests(unittest.TestCase):
    def test_credential_model_id_is_withheld(self):
        with self.assertRaises(RuntimeError) as ctx:
            model_eval.resolve_provider(SECRET)
        msg = str(ctx.exception)
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)
        # The registry list still helps the operator.
        self.assertIn("registry has:", msg)

    def test_credential_assignment_model_id_is_withheld(self):
        with self.assertRaises(RuntimeError) as ctx:
            model_eval.resolve_provider(ASSIGNMENT)
        msg = str(ctx.exception)
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)
        self.assertNotIn(ASSIGNMENT, msg)

    def test_bare_token_model_id_is_withheld(self):
        with self.assertRaises(RuntimeError) as ctx:
            model_eval.resolve_provider(TOKEN)
        msg = str(ctx.exception)
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(TOKEN, msg)

    def test_clean_model_id_still_names_itself(self):
        with self.assertRaises(RuntimeError) as ctx:
            model_eval.resolve_provider("no-such-model")
        msg = str(ctx.exception)
        self.assertIn("unknown model 'no-such-model'", msg)
        self.assertNotIn(WITHHELD, msg)


class EvalModelCliTests(unittest.TestCase):
    def test_credential_model_id_is_withheld(self):
        rc, out = _run(["eval-model", SECRET])
        self.assertEqual(rc, 1, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)

    def test_clean_model_id_still_names_itself(self):
        rc, out = _run(["eval-model", "no-such-model"])
        self.assertEqual(rc, 1, out)
        self.assertIn("unknown model 'no-such-model'", out)
        self.assertNotIn(WITHHELD, out)


class EvalModelSecurityCliTests(unittest.TestCase):
    def test_credential_model_id_is_withheld(self):
        rc, out = _run(["eval-model-security", SECRET])
        self.assertEqual(rc, 1, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)

    def test_clean_model_id_still_names_itself(self):
        rc, out = _run(["eval-model-security", "no-such-model"])
        self.assertEqual(rc, 1, out)
        self.assertIn("unknown model 'no-such-model'", out)
        self.assertNotIn(WITHHELD, out)


class ModelIdShownHelperTests(unittest.TestCase):
    def test_placeholder_value_still_echoes(self):
        self.assertEqual(
            model_eval._model_id_shown(
                "password = replace-me-before-deploy"),
            "password = replace-me-before-deploy")

    def test_clean_value_still_echoes(self):
        self.assertEqual(
            model_eval._model_id_shown("qwen3.5-4b"), "qwen3.5-4b")


if __name__ == "__main__":
    unittest.main()
