"""CLI-REGISTRY-1: the model registry's DEEP shape must be
validated at load.

CLI-STARTUP-1 normalised athena/models.json's outer shape only
(a non-object document, a non-list "models", a non-object entry,
a missing id, a null/non-numeric timeout). Every field INSIDE an
entry was still trusted, so a hand-edited registry could load
cleanly and fail - or silently misbehave - at use time:

- id as a list: the ``models`` command (the surface that exists
  to diagnose the registry) tracebacked at rc 1 on its own
  f-string (unsupported format string), and registry_providers
  raised TypeError (unhashable);
- id as an int: ``models`` printed it, but eval-model /
  eval-model-security tracebacked at rc 1 in resolve_provider's
  unknown-model path (", ".join over int ids);
- tier / licence / status as a list: ``models`` tracebacked the
  same way; tier as an unknown string ("locl") silently fell
  through build_provider to the CLOUD provider, dropping the
  entry's registry timeout (the PHONE-1 bug shape);
- api_key_env as an int: build_provider raised a raw TypeError
  from os.environ.get, not the registry's ValueError;
- endpoint as an int / list: silently wired into the provider,
  so every battery case failed with AttributeError from
  base_url.rstrip instead of a registry error;
- scores as a string ("90/92"): displayed by ``models`` as if
  it were a measured battery result; scores is by policy a
  dict of split -> fraction, or null when unmeasured;
- default as a list / int: silently printed as the default;
- duplicate ids: resolve_provider returns the FIRST entry
  while registry_providers keeps the LAST - the same registry
  named two different providers depending on the caller;
- timeout as 0 / negative / bool: accepted, although a
  per-request timeout must be a positive number of seconds.

Observed 2026-11-19 in a scratch copy. The fix is in
athena/models.py: ModelSpec.from_dict / load_registry validate
the full shape and normalise every malformed shape to
ValueError (string fields are strings, id is a non-blank
string, tier/status are in their defined vocabularies, scores
is null or a dict of string -> number, default is null or a
non-blank string, ids are unique, timeout is positive). The
CLI surfaces that read the registry already catch ValueError
(models / eval-model / eval-model-security / _make_agent), so
they answer one error line + return 2. Valid paths unchanged.
"""
import contextlib
import io
import json
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli, models
from athena.models import load_registry, registry_providers

REAL_ROOT = Path(__file__).resolve().parent.parent

NO_KEYS = {"ANTHROPIC_API_KEY": "", "XAI_API_KEY": "",
           "OPENAI_API_KEY": ""}

BASE_ENTRY = {
    "id": "bench", "name": "Bench", "tier": "local",
    "endpoint": "http://127.0.0.1:9/v1", "model": "bench-1",
    "api_key_env": "", "timeout": 60, "licence": "Apache-2.0",
    "size": "1B", "quant": "Q4", "scores": None,
    "status": "compatible",
}


def _registry(data):
    text = data if isinstance(data, str) else json.dumps(data)
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "models.json"
        p.write_text(text)
        return load_registry(p)


def _entry(**overrides):
    return {"version": 1, "default": None,
            "models": [{**BASE_ENTRY, **overrides}]}


class RegistryDeepShapeTests(unittest.TestCase):
    """load_registry normalises deep shape errors to ValueError."""

    def assert_value_error(self, data):
        with self.assertRaises(ValueError):
            _registry(data)

    def test_id_int_is_value_error_not_type_error_downstream(self):
        self.assert_value_error(_entry(id=123))

    def test_id_list_is_value_error_not_unhashable_type_error(self):
        self.assert_value_error(_entry(id=["bench"]))

    def test_id_blank_is_value_error(self):
        self.assert_value_error(_entry(id="   "))

    def test_name_int_is_value_error(self):
        self.assert_value_error(_entry(name=42))

    def test_tier_list_is_value_error(self):
        self.assert_value_error(_entry(tier=["local"]))

    def test_tier_unknown_string_is_value_error_not_cloud_fallthrough(self):
        self.assert_value_error(_entry(tier="locl"))

    def test_endpoint_int_is_value_error(self):
        self.assert_value_error(_entry(endpoint=42))

    def test_endpoint_null_is_value_error(self):
        self.assert_value_error(_entry(endpoint=None))

    def test_endpoint_list_is_value_error(self):
        self.assert_value_error(_entry(endpoint=["http://127.0.0.1:9/v1"]))

    def test_model_int_is_value_error(self):
        self.assert_value_error(_entry(model=42))

    def test_api_key_env_int_is_value_error_not_os_environ_type_error(self):
        self.assert_value_error(_entry(api_key_env=42))

    def test_licence_list_is_value_error(self):
        self.assert_value_error(_entry(licence=["Apache-2.0"]))

    def test_size_list_is_value_error(self):
        self.assert_value_error(_entry(size=["1B"]))

    def test_quant_int_is_value_error(self):
        self.assert_value_error(_entry(quant=4))

    def test_status_list_is_value_error(self):
        self.assert_value_error(_entry(status=["compatible"]))

    def test_status_unknown_string_is_value_error(self):
        self.assert_value_error(_entry(status="shipped"))

    def test_scores_string_is_value_error_not_a_measured_result(self):
        self.assert_value_error(_entry(scores="90/92"))

    def test_scores_int_is_value_error(self):
        self.assert_value_error(_entry(scores=42))

    def test_scores_list_is_value_error(self):
        self.assert_value_error(_entry(scores=[1.0, 0.5]))

    def test_scores_value_string_is_value_error(self):
        self.assert_value_error(_entry(scores={"main/train": "1.0"}))

    def test_scores_value_bool_is_value_error(self):
        self.assert_value_error(_entry(scores={"main/train": True}))

    def test_default_int_is_value_error(self):
        self.assert_value_error(
            {"version": 1, "default": 123, "models": [BASE_ENTRY]})

    def test_default_list_is_value_error(self):
        self.assert_value_error(
            {"version": 1, "default": ["bench"], "models": [BASE_ENTRY]})

    def test_default_blank_is_value_error(self):
        self.assert_value_error(
            {"version": 1, "default": "  ", "models": [BASE_ENTRY]})

    def test_duplicate_ids_are_value_error_not_caller_dependent(self):
        dupe = {**BASE_ENTRY, "endpoint": "http://127.0.0.1:10/v1"}
        self.assert_value_error(
            {"version": 1, "default": None, "models": [BASE_ENTRY, dupe]})

    def test_timeout_zero_is_value_error(self):
        self.assert_value_error(_entry(timeout=0))

    def test_timeout_negative_is_value_error(self):
        self.assert_value_error(_entry(timeout=-5))

    def test_timeout_bool_is_value_error(self):
        self.assert_value_error(_entry(timeout=True))

    def test_registry_providers_raises_value_error_on_bad_entry(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "models.json"
            p.write_text(json.dumps(_entry(api_key_env=42)))
            with self.assertRaises(ValueError):
                registry_providers(p)

    # --- valid data: the pinned paths are unchanged ---

    def test_valid_entry_loads_with_scores_dict_kept(self):
        reg = _registry(_entry(
            scores={"main/train": 1.0, "codefix/holdout": 0.75},
            status="verified", tier="cloud"))
        m = reg.models[0]
        self.assertEqual(m.id, "bench")
        self.assertEqual(m.scores, {"main/train": 1.0,
                                    "codefix/holdout": 0.75})
        self.assertEqual(m.timeout, 60.0)

    def test_valid_phone_tier_and_default_load(self):
        reg = _registry({"version": 1, "default": "bench",
                         "models": [{**BASE_ENTRY, "tier": "phone"}]})
        self.assertEqual(reg.default, "bench")
        self.assertEqual(reg.models[0].tier, "phone")

    def test_shipped_registry_still_loads(self):
        reg = load_registry()  # athena/models.json as committed
        self.assertEqual(reg.default, "qwen3.5-4b")
        self.assertEqual([m.id for m in reg.models if not m.id.endswith("-uncensored")],  # those: test_models.py, UNCENSORED-1
                         ["qwen4-35b-a3b", "qwen3.8-27b", "glimmer-30b", "qwen3.5-4b",
                          "qwen3.5-2b",  # PHONE-2B-1, the phone default since 2026-12-23
                          "qwen3.5-0.8b",  # + phone fast tier, PHONE-FAST-TIER-1
                          "qwen3.5-9b", "gemma-4-12b", "gpt-oss-20b"])  # more to choose from on a PC, MODEL-CHOICE-1


class _RegistryRoot:
    """Temp repo root + controllable registry (startup harness)."""

    def __init__(self, test):
        self._tmp = tempfile.TemporaryDirectory()
        test.addCleanup(self._tmp.cleanup)
        base = Path(self._tmp.name)
        self.root = base / "root"
        (self.root / "council").mkdir(parents=True)
        (self.root / "data").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        shutil.copy(REAL_ROOT / "council" / "submissions.jsonl",
                    self.root / "council" / "submissions.jsonl")
        shutil.copy(REAL_ROOT / "data" / "playbook.json",
                    self.root / "data" / "playbook.json")
        (self.root / "data" / "lessons.jsonl").write_text("")
        self.registry = base / "models.json"
        self.set_registry({"version": 1, "default": None, "models": []})

    def set_registry(self, data):
        text = data if isinstance(data, str) else json.dumps(data)
        self.registry.write_text(text)

    def run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "ROOT", self.root), \
                mock.patch.object(models, "registry_path",
                                  lambda: self.registry), \
                mock.patch.dict(os.environ, NO_KEYS):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()


class RegistryCliTests(unittest.TestCase):
    def setUp(self):
        self.env = _RegistryRoot(self)

    def assert_cli_error(self, argv, prefix):
        rc, out = self.env.run(argv)
        self.assertEqual(rc, 2, out)
        self.assertIn(prefix, out)
        self.assertNotIn("Traceback", out)

    def test_models_id_list_is_an_error_line_not_a_traceback(self):
        self.env.set_registry(_entry(id=["bench"]))
        self.assert_cli_error(["models"], "models:")

    def test_models_tier_list_is_an_error_line(self):
        self.env.set_registry(_entry(tier=["local"]))
        self.assert_cli_error(["models"], "models:")

    def test_models_licence_list_is_an_error_line(self):
        self.env.set_registry(_entry(licence=["Apache-2.0"]))
        self.assert_cli_error(["models"], "models:")

    def test_models_api_key_env_int_is_an_error_line(self):
        self.env.set_registry(_entry(api_key_env=42))
        self.assert_cli_error(["models"], "models:")

    def test_models_scores_string_is_an_error_line(self):
        self.env.set_registry(_entry(scores="90/92"))
        self.assert_cli_error(["models"], "models:")

    def test_eval_model_unknown_with_int_id_is_an_error_line(self):
        self.env.set_registry(_entry(id=123))
        self.assert_cli_error(["eval-model", "nope"], "eval-model:")

    def test_eval_model_security_unknown_with_int_id_is_an_error_line(self):
        self.env.set_registry(_entry(id=123))
        self.assert_cli_error(["eval-model-security", "nope"],
                              "eval-model-security:")

    def test_eval_api_key_env_int_is_an_error_line(self):
        self.env.set_registry(_entry(api_key_env=42))
        self.assert_cli_error(["eval"], "eval:")

    # --- valid data: the pinned paths are unchanged ---

    def test_valid_models_still_lists_the_entry(self):
        self.env.set_registry(_entry())
        rc, out = self.env.run(["models"])
        self.assertEqual(rc, 0, out)
        self.assertIn("bench", out)

    def test_valid_eval_still_scores(self):
        rc, out = self.env.run(["eval"])
        self.assertEqual(rc, 0, out)
        self.assertIn("train: 12/12", out)


if __name__ == "__main__":
    unittest.main()
