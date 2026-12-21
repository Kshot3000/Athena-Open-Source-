"""CLI-FLAGS-1: a flag that is present but missing its value must be
a usage error, never silently ignored.

Observed 2026-11-18: the model-battery branches guarded their flag
lookups (`"--suite" in argv and index + 1 < len(argv)`), so a trailing
flag with no value was dropped without a word:
  - `eval-model <id> --suite` proceeded as `--suite all` - the FULL
    battery including codefix, the most expensive run, when the user
    was trying to narrow it;
  - `eval-model-security <id> --split` ran BOTH splits;
  - `eval-model-security <id> --json` ran the battery and silently
    wrote no raw-replies file - the output the user asked for, lost.

The CLI-ARGS-1 rule applies: convert at the CLI surface (usage line +
return 2), library APIs unchanged. The --json check must happen
BEFORE the battery runs - discovering it afterwards would repeat the
CLI-IO-1 sin of an error surfacing only after the full battery.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class _OkProvider:
    """Available stub provider; the scorers are mocked, so complete()
    is never reached."""

    name = "stub-model"
    model = "Stub-1"
    available = True
    timeout = 60.0

    def complete(self, messages, system=None):
        return "ok"


def _score_stub(*_args, **_kw):
    return {"passed": 0, "total": 0, "rate": 0.0, "seconds": 0,
            "failures": []}


def _run_eval_model(argv):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent), \
            mock.patch("athena.model_eval.resolve_provider",
                       return_value=_OkProvider()), \
            mock.patch("athena.model_eval.score_provider",
                       side_effect=_score_stub) as sp, \
            mock.patch("athena.model_eval.score_codefix",
                       side_effect=_score_stub) as sc:
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue(), sp, sc


def _run_eval_model_security(argv):
    buf = io.StringIO()
    seen = {}

    def fake_score(provider, split=None):
        seen["split"] = split
        return {"model": "stub-model", "pack": "aegis-1",
                "split": split, "totals": {}, "results": []}

    with mock.patch.object(cli, "Agent", _StubAgent), \
            mock.patch("athena.model_eval.resolve_provider",
                       return_value=_OkProvider()), \
            mock.patch("athena.model_security.score_model_security",
                       side_effect=fake_score) as scorer:
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue(), scorer, seen


class MissingFlagValueTests(unittest.TestCase):
    def test_eval_model_suite_without_value_is_usage_error(self):
        rc, out, sp, sc = _run_eval_model(
            ["eval-model", "stub-model", "--suite"])
        self.assertEqual(rc, 2)
        self.assertIn("usage:", out)
        sp.assert_not_called()
        sc.assert_not_called()

    def test_eval_model_security_split_without_value_is_usage_error(self):
        rc, out, scorer, _seen = _run_eval_model_security(
            ["eval-model-security", "stub-model", "--split"])
        self.assertEqual(rc, 2)
        self.assertIn("usage:", out)
        scorer.assert_not_called()

    def test_eval_model_security_json_without_value_is_usage_error(self):
        # Must fail BEFORE the battery: the scorer is never called.
        rc, out, scorer, _seen = _run_eval_model_security(
            ["eval-model-security", "stub-model", "--json"])
        self.assertEqual(rc, 2)
        self.assertIn("usage:", out)
        scorer.assert_not_called()


class ValidFlagValueTests(unittest.TestCase):
    def test_eval_model_suite_value_still_narrows_battery(self):
        rc, out, sp, sc = _run_eval_model(
            ["eval-model", "stub-model", "--suite", "triage"])
        self.assertEqual(rc, 0)
        self.assertTrue(sp.called)
        sc.assert_not_called()

    def test_eval_model_security_split_value_still_passes_through(self):
        rc, out, scorer, seen = _run_eval_model_security(
            ["eval-model-security", "stub-model", "--split", "train"])
        self.assertEqual(rc, 0)
        self.assertEqual(seen.get("split"), "train")

    def test_eval_model_security_json_value_still_writes_file(self):
        with tempfile.TemporaryDirectory() as td:
            jf = str(Path(td) / "raw.json")
            rc, out, scorer, _seen = _run_eval_model_security(
                ["eval-model-security", "stub-model", "--json", jf])
            self.assertEqual(rc, 0)
            self.assertIn("raw replies:", out)
            payload = json.loads(Path(jf).read_text())
            self.assertEqual(payload["model"], "stub-model")


if __name__ == "__main__":
    unittest.main()
