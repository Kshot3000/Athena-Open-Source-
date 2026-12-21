"""CLI-EVALMODEL-SECRET-1 (#272): the eval-model print surfaces must
not echo credential-shaped registry values.

The command printed the provider's name - the registry entry id -
on its not-available line, and both the name and the provider's
model string on its header line. A poisoned registry entry's
credential-shaped id or model therefore reached the terminal raw -
the same shape screened for eval-model-security in #270 and the
neighbouring CLI surfaces in #256/#264/#265/#267. The name and the
model are now screened at this command's print surface via
_eval_model_shown: clean values still name themselves, placeholders
still echo.
"""
import contextlib
import io
import unittest
from unittest import mock

from athena import cli


SECRET = "sk-" + "A" * 40
ASSIGNMENT = f"password = {SECRET}"
WITHHELD = cli.WITHHELD_EVAL_MODEL_VALUE


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class _Provider:
    def __init__(self, name="stub-model", model="stub-model",
                 available=True):
        self.name = name
        self.model = model
        self.available = available


def _run_not_available(provider):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent), \
            mock.patch("athena.model_eval.resolve_provider",
                       return_value=provider):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["eval-model", "stub-model"])
    return rc, buf.getvalue()


def _run_header(provider):
    score = {"passed": 1, "total": 1, "rate": 1.0, "seconds": 0,
             "failures": []}
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent), \
            mock.patch("athena.model_eval.resolve_provider",
                       return_value=provider), \
            mock.patch("athena.model_eval.routing_suites",
                       return_value={"main": []}), \
            mock.patch("athena.model_eval.score_provider",
                       return_value=score):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["eval-model", "stub-model",
                           "--suite", "main"])
    return rc, buf.getvalue()


class NotAvailableLineTests(unittest.TestCase):
    def test_poisoned_name_is_withheld(self):
        rc, out = _run_not_available(
            _Provider(name=SECRET, available=False))
        self.assertEqual(rc, 1, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(WITHHELD, out)
        self.assertIn("provider not available", out)

    def test_assignment_shaped_name_is_withheld(self):
        rc, out = _run_not_available(
            _Provider(name=ASSIGNMENT, available=False))
        self.assertEqual(rc, 1, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(WITHHELD, out)

    def test_clean_name_still_names_itself(self):
        rc, out = _run_not_available(
            _Provider(name="qwen3.5-4b", available=False))
        self.assertEqual(rc, 1, out)
        self.assertIn("qwen3.5-4b: provider not available", out)
        self.assertNotIn(WITHHELD, out)


class HeaderLineTests(unittest.TestCase):
    def test_poisoned_name_and_model_are_withheld(self):
        rc, out = _run_header(_Provider(name=SECRET, model=ASSIGNMENT))
        self.assertEqual(rc, 0, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(ASSIGNMENT, out)
        self.assertIn(WITHHELD, out)
        self.assertIn("model-battery:", out)

    def test_poisoned_model_alone_is_withheld_name_stays(self):
        rc, out = _run_header(
            _Provider(name="qwen3.5-4b", model=SECRET))
        self.assertEqual(rc, 0, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(WITHHELD, out)
        self.assertIn("model-battery: qwen3.5-4b", out)

    def test_clean_header_still_names_itself(self):
        rc, out = _run_header(
            _Provider(name="qwen3.5-4b", model="qwen3.5-4b"))
        self.assertEqual(rc, 0, out)
        self.assertIn("model-battery: qwen3.5-4b", out)
        self.assertIn("model qwen3.5-4b)", out)
        self.assertNotIn(WITHHELD, out)


class ShownHelperTests(unittest.TestCase):
    def test_placeholder_value_still_echoes(self):
        self.assertEqual(
            cli._eval_model_shown(
                "password = replace-me-before-deploy"),
            "password = replace-me-before-deploy")


if __name__ == "__main__":
    unittest.main()
