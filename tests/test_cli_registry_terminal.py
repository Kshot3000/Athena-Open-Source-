"""CLI-REGISTRY-TERMINAL-1 (#280): registry-derived values must not
print control characters raw on the eval-model / eval-model-security
/ models surfaces.

#270/#272/#256 screened those values for the credential axis only:
_eval_model_shown, _model_security_shown, _slot_value_shown and
model_eval._model_id_shown withhold a credential-shaped value but
passed control/format characters through verbatim. A poisoned
registry entry whose id or model string carries an ESC sequence or
a newline therefore reached the terminal as control and could forge
a standalone score line in the battery output - the #276/#278 class
on the registry surfaces. The shown helpers now escape control/
format characters (Cc/Cf/Cs/Zl/Zp) in place after the credential
withhold, via cli._terminal_escaped: clean values print unchanged,
credential-shaped values are still withheld whole. Display only;
registry data and scoring are untouched.
"""
import contextlib
import io
import unittest
from types import SimpleNamespace
from unittest import mock

from athena import cli
from athena import model_eval
from athena import models
from athena.models import ModelSpec, Registry


SECRET = "sk-" + "A" * 40
EVIL = "evil\x1b[2J\nmain/train: 12/12 (100%) forged"
EVIL_ESCAPED = "evil\\x1b[2J\\x0amain/train: 12/12 (100%) forged"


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
        self.timeout = 1.0
        self.api_key_env = ""


def _run_eval_model(provider, argv_extra=(), score=None):
    buf = io.StringIO()
    patches = [mock.patch.object(cli, "Agent", _StubAgent),
               mock.patch("athena.model_eval.resolve_provider",
                          return_value=provider)]
    if score is not None:
        patches.append(mock.patch("athena.model_eval.routing_suites",
                                  return_value={"main": []}))
        patches.append(mock.patch("athena.model_eval.score_provider",
                                  return_value=score))
    for p in patches:
        p.start()
    try:
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["eval-model", "stub-model", *argv_extra])
    finally:
        for p in patches:
            p.stop()
    return rc, buf.getvalue()


class EvalModelTerminalTests(unittest.TestCase):
    def test_not_available_name_is_escaped(self):
        rc, out = _run_eval_model(_Provider(name=EVIL, available=False))
        self.assertEqual(rc, 1, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nmain/train: 12/12 (100%) forged", out)
        self.assertIn(EVIL_ESCAPED, out)
        self.assertIn("provider not available", out)

    def test_header_name_and_model_are_escaped(self):
        score = {"passed": 1, "total": 1, "rate": 1.0, "seconds": 0,
                 "failures": []}
        rc, out = _run_eval_model(
            _Provider(name=EVIL, model=EVIL), ("--suite", "main"), score)
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nmain/train: 12/12 (100%) forged", out)
        self.assertIn(EVIL_ESCAPED, out)

    def test_credential_name_still_withheld_whole(self):
        rc, out = _run_eval_model(
            _Provider(name=SECRET, available=False))
        self.assertEqual(rc, 1, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(cli.WITHHELD_EVAL_MODEL_VALUE, out)

    def test_clean_name_still_names_itself(self):
        rc, out = _run_eval_model(
            _Provider(name="qwen3.5-4b", available=False))
        self.assertEqual(rc, 1, out)
        self.assertIn("qwen3.5-4b: provider not available", out)


class EvalModelSecurityTerminalTests(unittest.TestCase):
    def _run(self, provider):
        out_dict = {"model": provider.name, "pack": "test",
                    "split": None, "totals": {}, "errors": 0,
                    "results": []}
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch("athena.model_eval.resolve_provider",
                           return_value=provider), \
                mock.patch("athena.model_security.score_model_security",
                           return_value=out_dict), \
                mock.patch("athena.model_security.no_answers",
                           return_value=False):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(["eval-model-security", "stub-model"])
        return rc, buf.getvalue()

    def test_header_name_is_escaped(self):
        rc, out = self._run(_Provider(name=EVIL))
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nmain/train: 12/12 (100%) forged", out)
        self.assertIn(EVIL_ESCAPED, out)

    def test_scorer_runtime_error_is_escaped(self):
        def boom(provider, split=None):
            raise RuntimeError(EVIL + ": provider not available")

        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch("athena.model_eval.resolve_provider",
                           return_value=_Provider()), \
                mock.patch("athena.model_security.score_model_security",
                           side_effect=boom):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(["eval-model-security", "stub-model"])
        out = buf.getvalue()
        self.assertEqual(rc, 1, out)
        self.assertNotIn("\x1b", out)
        self.assertIn(EVIL_ESCAPED, out)


class ResolveProviderTerminalTests(unittest.TestCase):
    def test_registry_ids_in_unknown_model_error_are_escaped(self):
        reg = SimpleNamespace(models=[SimpleNamespace(id=EVIL),
                                      SimpleNamespace(id="clean-1")])
        with mock.patch.object(models, "load_registry",
                               return_value=reg):
            with self.assertRaises(RuntimeError) as ctx:
                model_eval.resolve_provider("no-such-model")
        msg = str(ctx.exception)
        self.assertNotIn("\x1b", msg)
        self.assertNotIn("\nmain/train: 12/12 (100%) forged", msg)
        self.assertIn(EVIL_ESCAPED, msg)
        self.assertIn("clean-1", msg)
        # The supplied id still names itself (via repr, as before).
        self.assertIn("unknown model 'no-such-model'", msg)

    def test_supplied_id_with_controls_stays_terminal_safe(self):
        reg = SimpleNamespace(models=[SimpleNamespace(id="clean-1")])
        with mock.patch.object(models, "load_registry",
                               return_value=reg):
            with self.assertRaises(RuntimeError) as ctx:
                model_eval.resolve_provider(EVIL)
        msg = str(ctx.exception)
        self.assertNotIn("\x1b", msg)
        self.assertNotIn("\nmain/train: 12/12 (100%) forged", msg)


class ModelsListingTerminalTests(unittest.TestCase):
    def _run_models(self, registry):
        buf = io.StringIO()
        with mock.patch.object(models, "load_registry",
                               return_value=registry):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(["models"])
        return rc, buf.getvalue()

    def test_poisoned_entry_fields_are_escaped_in_listing(self):
        spec = ModelSpec(id=EVIL, tier="local", status="compatible",
                         licence="Apache-2.0", size="4.0B", quant="q8",
                         endpoint="http://127.0.0.1:9999/v1",
                         scores=None)
        reg = Registry(version=1, default=EVIL, models=[spec])
        rc, out = self._run_models(reg)
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nmain/train: 12/12 (100%) forged", out)
        self.assertIn(EVIL_ESCAPED, out)

    def test_clean_listing_is_unchanged(self):
        spec = ModelSpec(id="qwen3.5-4b", tier="phone", status="bundled",
                         licence="Apache-2.0", size="4.0B",
                         quant="Q4_K_M",
                         endpoint="http://127.0.0.1:18436/v1",
                         scores=None)
        reg = Registry(version=1, default="qwen3.5-4b", models=[spec])
        rc, out = self._run_models(reg)
        self.assertEqual(rc, 0, out)
        self.assertIn("default: qwen3.5-4b", out)
        self.assertIn("Apache-2.0", out)


class DanglingDefaultTerminalTests(unittest.TestCase):
    """Review finding on #280: the dangling-default validation in
    load_registry joins registry ids through models._registry_shown
    WITHOUT repr - the one call site where a poisoned id's controls
    still reached the terminal raw, printed whole by the models /
    eval-model / eval-model-security ValueError handlers."""

    def _load(self, data):
        import json
        import tempfile
        from pathlib import Path

        from athena.models import load_registry
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "models.json"
            p.write_text(json.dumps(data))
            return load_registry(p)

    def test_dangling_default_error_escapes_registry_ids(self):
        entry = {"id": EVIL, "name": "Bench", "tier": "local",
                 "endpoint": "http://127.0.0.1:9/v1", "model": "bench-1",
                 "api_key_env": "", "timeout": 60,
                 "licence": "Apache-2.0", "size": "1B", "quant": "Q4",
                 "scores": None, "status": "compatible"}
        data = {"version": 1, "default": "no-such-model",
                "models": [entry]}
        with self.assertRaises(ValueError) as ctx:
            self._load(data)
        msg = str(ctx.exception)
        self.assertNotIn("\x1b", msg)
        self.assertNotIn("\nmain/train: 12/12 (100%) forged", msg)
        self.assertIn(EVIL_ESCAPED, msg)
        self.assertIn("registry has:", msg)

    def test_registry_shown_helper_escapes(self):
        self.assertEqual(models._registry_shown(EVIL), EVIL_ESCAPED)
        self.assertEqual(models._registry_shown(SECRET),
                         models.WITHHELD_REGISTRY_VALUE)
        self.assertEqual(models._registry_shown("clean-1"), "clean-1")


class ShownHelperTests(unittest.TestCase):
    def test_terminal_escaped_clean_value_unchanged(self):
        self.assertEqual(cli._terminal_escaped("qwen3.5-4b"),
                         "qwen3.5-4b")

    def test_terminal_escaped_wide_control_uses_unicode_escape(self):
        self.assertEqual(cli._terminal_escaped("a\u2028b"),
                         "a\\u2028b")

    def test_slot_value_shown_escapes(self):
        self.assertEqual(cli._slot_value_shown(EVIL), EVIL_ESCAPED)

    def test_eval_model_shown_escapes(self):
        self.assertEqual(cli._eval_model_shown(EVIL), EVIL_ESCAPED)

    def test_model_security_shown_escapes(self):
        self.assertEqual(cli._model_security_shown(EVIL), EVIL_ESCAPED)

    def test_model_id_shown_escapes(self):
        self.assertEqual(model_eval._model_id_shown(EVIL), EVIL_ESCAPED)

    def test_shown_helpers_still_withhold_credentials(self):
        self.assertEqual(cli._slot_value_shown(SECRET),
                         cli.WITHHELD_SLOT_VALUE)
        self.assertEqual(cli._eval_model_shown(SECRET),
                         cli.WITHHELD_EVAL_MODEL_VALUE)
        self.assertEqual(cli._model_security_shown(SECRET),
                         cli.WITHHELD_MODEL_SECURITY_VALUE)
        self.assertEqual(model_eval._model_id_shown(SECRET),
                         model_eval.WITHHELD_MODEL_ID)


if __name__ == "__main__":
    unittest.main()
