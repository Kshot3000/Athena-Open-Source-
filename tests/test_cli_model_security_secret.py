"""CLI-MODELSECURITY-SECRET-1 (#270): the eval-model-security error
surfaces must not echo credential-shaped registry values.

The command printed the provider's name - the registry entry id -
on its header, URLError and no-answers lines; the URLError line
also printed cause.describe() (whose auth_rejected message embeds
the entry's key-env name) and the raw exception (whose text embeds
the entry endpoint), and the scorer's RuntimeError preflight line
carries the same provider name. A poisoned registry entry's
credential-shaped id/endpoint/key-env name therefore reached the
terminal raw - the same shape screened for the neighbouring CLI
surfaces in #256/#264/#265/#267. The name, the cause message and
the exception detail are now screened at this command's print
surface via _model_security_shown: the cause kind stays named,
clean values still name themselves, placeholders still echo.
"""
import contextlib
import io
import unittest
import urllib.error
from unittest import mock

from athena import cli


SECRET = "sk-" + "A" * 40
ASSIGNMENT = f"password = {SECRET}"
WITHHELD = cli.WITHHELD_MODEL_SECURITY_VALUE


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class _Provider:
    def __init__(self, name="stub-model", api_key_env=""):
        self.name = name
        self.timeout = 1.0
        self.api_key_env = api_key_env


def _run(provider, side_effect):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent), \
            mock.patch("athena.model_eval.resolve_provider",
                       return_value=provider), \
            mock.patch("athena.model_security.score_model_security",
                       side_effect=side_effect):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["eval-model-security", "stub-model"])
    return rc, buf.getvalue()


class UrlErrorLineTests(unittest.TestCase):
    def test_poisoned_name_key_env_and_endpoint_are_withheld(self):
        def boom(provider, split=None):
            raise urllib.error.HTTPError(
                url=f"http://127.0.0.1:9/{SECRET}", code=401,
                msg="Unauthorized", hdrs={}, fp=None)

        rc, out = _run(_Provider(name=SECRET, api_key_env=ASSIGNMENT),
                       boom)
        self.assertEqual(rc, 1, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(ASSIGNMENT, out)
        self.assertIn(WITHHELD, out)
        # The failure class still names itself.
        self.assertIn("auth_rejected", out)

    def test_poisoned_endpoint_in_url_error_detail_is_withheld(self):
        def boom(provider, split=None):
            raise urllib.error.URLError(
                f"cannot reach http://127.0.0.1:9/{SECRET}")

        rc, out = _run(_Provider(name=SECRET), boom)
        self.assertEqual(rc, 1, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(WITHHELD, out)
        self.assertIn("unreachable", out)

    def test_clean_url_error_line_still_names_itself(self):
        def boom(provider, split=None):
            raise urllib.error.URLError("connection refused")

        rc, out = _run(_Provider(name="qwen3.5-4b"), boom)
        self.assertEqual(rc, 1, out)
        self.assertIn("qwen3.5-4b: server_not_started", out)
        self.assertIn("connection refused", out)
        self.assertNotIn(WITHHELD, out)


class ScorerPreflightTests(unittest.TestCase):
    def test_poisoned_name_in_preflight_line_is_withheld(self):
        def boom(provider, split=None):
            raise RuntimeError(
                f"{SECRET}: provider not available - check the model "
                "registry entry and the server/key behind it")

        rc, out = _run(_Provider(name=SECRET), boom)
        self.assertEqual(rc, 1, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(WITHHELD, out)

    def test_clean_preflight_line_still_names_itself(self):
        def boom(provider, split=None):
            raise RuntimeError(
                "qwen3.5-4b: provider not available - check the model "
                "registry entry and the server/key behind it")

        rc, out = _run(_Provider(name="qwen3.5-4b"), boom)
        self.assertEqual(rc, 1, out)
        self.assertIn("qwen3.5-4b: provider not available", out)
        self.assertNotIn(WITHHELD, out)


class ReturnedResultsTests(unittest.TestCase):
    def test_error_result_and_no_answers_lines_are_screened(self):
        # The real scorer catches per-case provider exceptions into
        # results instead of propagating them, so the ERR line (which
        # prints r.error, built from the raw exception text) and the
        # no-answers line are the reachable print surfaces for the
        # same poisoned values.
        from athena.model_security import ModelSecResult

        result = ModelSecResult(
            text="case", split="train", expected="flag", reply="",
            signals={}, result="error",
            error=(f"unreachable: URLError: <urlopen error "
                   f"http://127.0.0.1:9/{SECRET}>"))
        out = {"model": SECRET, "pack": "aegis-1", "split": "train",
               "totals": {}, "errors": 1, "results": [result]}
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch("athena.model_eval.resolve_provider",
                           return_value=_Provider(name=SECRET)), \
                mock.patch("athena.model_security.score_model_security",
                           return_value=out):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(["eval-model-security", "stub-model"])
        text = buf.getvalue()
        self.assertEqual(rc, 1, text)
        self.assertNotIn(SECRET, text)
        self.assertIn(WITHHELD, text)
        self.assertIn("ERR", text)
        self.assertIn("got no answers", text)


class ShownHelperTests(unittest.TestCase):
    def test_placeholder_value_still_echoes(self):
        self.assertEqual(
            cli._model_security_shown(
                "password = replace-me-before-deploy"),
            "password = replace-me-before-deploy")

    def test_cause_kind_stays_outside_the_screen(self):
        from athena.runtime_errors import RuntimeFailure

        cause = RuntimeFailure("auth_rejected", ASSIGNMENT, False)
        shown = cli._model_security_cause_shown(cause)
        self.assertTrue(shown.startswith("auth_rejected - "), shown)
        self.assertNotIn(SECRET, shown)
        self.assertIn(WITHHELD, shown)


if __name__ == "__main__":
    unittest.main()
