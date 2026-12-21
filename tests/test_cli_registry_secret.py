"""CLI-REGISTRY-SECRET-1 (#264): the model registry's own surfaces
must not echo credential-shaped registry content.

The credential-echo sweep was closed per-surface, but the registry
was never probed against a poisoned file: ModelSpec.from_dict /
load_registry validation errors interpolated the offending content
verbatim (entry dumps, ids, tier/status, field values, scores,
timeout, roles, the duplicate-id and dangling-default cross-
references), and every CLI surface that answers a malformed
registry prints those errors whole. Worse, a VALID entry carrying
a credential-shaped free-string field (id, licence, endpoint path,
size/quant, the default) loaded cleanly and the `models` listing
printed it raw at rc 0.

models.py now screens each registry-content interpolation at the
raise (_registry_shown, the #256 treatment: screening at the raise
covers every caller that prints the error), the CLI listing
screens each printed field, and resolve_provider's registry list
screens each id (#256 screened only the requested id). Clean
values still name themselves so operators can fix the entry, and
placeholder values still echo.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena import model_eval
from athena import models
from athena.models import ModelSpec, Registry

SECRET = "sk-" + "probe" + "Z9Y8X7W6V5U4T3S2R1Q0"
TOKEN = "AKIA" + "Z9Y8X7W6V5U4T3S2"
WITHHELD = models.WITHHELD_REGISTRY_VALUE
SLOT_WITHHELD = cli.WITHHELD_SLOT_VALUE


def _from_dict_error(entry):
    with unittest.TestCase().assertRaises(ValueError) as ctx:
        ModelSpec.from_dict(entry)
    return str(ctx.exception)


class FromDictScreenTests(unittest.TestCase):
    def test_non_object_entry_is_withheld(self):
        msg = _from_dict_error(SECRET)
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_missing_id_dump_is_withheld(self):
        msg = _from_dict_error({"tier": "local", "licence": SECRET})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_credential_id_is_withheld_in_field_errors(self):
        msg = _from_dict_error({"id": SECRET, "tier": "bogus"})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)
        # The clean offending value still names itself.
        self.assertIn("bogus", msg)

    def test_credential_tier_is_withheld(self):
        msg = _from_dict_error({"id": "m1", "tier": SECRET})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)
        self.assertIn("'m1'", msg)

    def test_credential_status_is_withheld(self):
        msg = _from_dict_error({"id": "m1", "status": TOKEN})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(TOKEN, msg)

    def test_non_string_field_value_is_withheld(self):
        msg = _from_dict_error({"id": "m1", "licence": [SECRET]})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_scores_dump_is_withheld(self):
        msg = _from_dict_error({"id": "m1", "scores": {"note": SECRET}})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_timeout_string_error_is_withheld(self):
        msg = _from_dict_error({"id": "m1", "timeout": SECRET})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_timeout_range_value_is_withheld(self):
        msg = _from_dict_error({"id": SECRET, "timeout": -5})
        self.assertNotIn(SECRET, msg)
        self.assertIn("-5", msg)

    def test_max_tokens_dump_is_withheld(self):
        msg = _from_dict_error({"id": "m1", "max_tokens": SECRET})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_enable_thinking_value_is_withheld(self):
        msg = _from_dict_error({"id": "m1", "enable_thinking": SECRET})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_roles_dump_is_withheld(self):
        msg = _from_dict_error({"id": "m1", "roles": [SECRET]})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_endpoint_error_carries_no_secret(self):
        msg = _from_dict_error({"id": "m1", "endpoint": SECRET})
        self.assertNotIn(SECRET, msg)

    def test_truncation_straddle_leaks_no_fragment(self):
        # Screening runs before the [:120] cut: a secret straddling
        # the cut must not leak its prefix fragment (reviewer
        # should-fix, #264).
        entry = {"pad": "x" * 90, "licence": SECRET}
        msg = _from_dict_error(entry)
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)
        self.assertNotIn("sk-probeZ9", msg)

    def test_bearer_shaped_tier_is_withheld(self):
        bearer = "Bearer " + "Z9Y8X7W6V5U4T3S2R1Q0P9O8"
        msg = _from_dict_error({"id": "m1", "tier": bearer})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(bearer, msg)

    def test_conversion_errors_do_not_chain_the_raw_cause(self):
        # The screened message must not be undermined by __cause__:
        # float()/int() embed the value in their own message
        # (reviewer should-fix, #264).
        with self.assertRaises(ValueError) as ctx:
            ModelSpec.from_dict({"id": "m1", "timeout": SECRET})
        self.assertIsNone(ctx.exception.__cause__)
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "models.json"
            path.write_text(json.dumps({"version": SECRET,
                                        "models": []}))
            with self.assertRaises(ValueError) as ctx:
                models.load_registry(path)
        self.assertIsNone(ctx.exception.__cause__)

    def test_clean_errors_still_name_the_value(self):
        msg = _from_dict_error({"id": "m1", "tier": "bogus-tier"})
        self.assertIn("'bogus-tier'", msg)
        self.assertNotIn(WITHHELD, msg)
        msg = _from_dict_error({"id": "m2", "scores": {"main": 42}})
        self.assertIn('"main": 42', msg)
        self.assertNotIn(WITHHELD, msg)


class LoadRegistryScreenTests(unittest.TestCase):
    def _load_error(self, data):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "models.json"
            path.write_text(json.dumps(data))
            with self.assertRaises(ValueError) as ctx:
                models.load_registry(path)
            return str(ctx.exception)

    def _entry(self, model_id):
        return {"id": model_id, "tier": "local",
                "status": "compatible",
                "endpoint": "http://127.0.0.1:9999/v1", "scores": None}

    def test_duplicate_id_is_withheld(self):
        msg = self._load_error(
            {"models": [self._entry(SECRET), self._entry(SECRET)]})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_dangling_default_and_listed_id_are_withheld(self):
        msg = self._load_error(
            {"default": SECRET, "models": [self._entry(TOKEN),
                                           self._entry("clean-1")]})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)
        self.assertNotIn(TOKEN, msg)
        # Clean ids in the cross-reference still help the operator.
        self.assertIn("clean-1", msg)

    def test_non_string_default_is_withheld(self):
        msg = self._load_error({"default": [SECRET], "models": []})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_non_integer_version_is_withheld(self):
        msg = self._load_error({"version": SECRET, "models": []})
        self.assertIn(WITHHELD, msg)
        self.assertNotIn(SECRET, msg)

    def test_clean_duplicate_id_still_named(self):
        msg = self._load_error(
            {"models": [self._entry("dup-1"), self._entry("dup-1")]})
        self.assertIn("'dup-1'", msg)
        self.assertNotIn(WITHHELD, msg)


class ModelsListingScreenTests(unittest.TestCase):
    def _run_models(self, registry):
        buf = io.StringIO()
        with mock.patch.object(models, "load_registry",
                               return_value=registry):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(["models"])
        return rc, buf.getvalue()

    def test_valid_poisoned_entry_is_withheld_in_listing(self):
        spec = ModelSpec(id=SECRET, tier="local", status="compatible",
                         licence=TOKEN, size=SECRET, quant="q8",
                         endpoint="http://127.0.0.1:9999/" + TOKEN,
                         scores={"main": 0.5})
        reg = Registry(version=1, default=SECRET, models=[spec])
        rc, out = self._run_models(reg)
        self.assertEqual(rc, 0, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(TOKEN, out)
        self.assertIn(SLOT_WITHHELD, out)

    def test_clean_listing_is_unchanged(self):
        spec = ModelSpec(id="qwen3.5-4b", tier="phone", status="bundled",
                         licence="Apache-2.0", size="4.0B", quant="Q4_K_M",
                         endpoint="http://127.0.0.1:18436/v1",
                         scores=None)
        reg = Registry(version=1, default="qwen3.5-4b", models=[spec])
        rc, out = self._run_models(reg)
        self.assertEqual(rc, 0, out)
        self.assertIn("default: qwen3.5-4b", out)
        self.assertIn("qwen3.5-4b", out)
        self.assertIn("Apache-2.0", out)
        self.assertIn("http://127.0.0.1:18436/v1", out)
        self.assertNotIn(SLOT_WITHHELD, out)

    def test_clean_listing_with_scores_is_unchanged(self):
        spec = ModelSpec(id="qwen3.5-4b", tier="phone", status="bundled",
                         licence="Apache-2.0", size="4.0B", quant="Q4_K_M",
                         endpoint="http://127.0.0.1:18436/v1",
                         scores={"main/train": 1.0, "main/holdout": 0.9})
        reg = Registry(version=1, default=None, models=[spec])
        rc, out = self._run_models(reg)
        self.assertEqual(rc, 0, out)
        self.assertIn('"main/train": 1.0', out)
        self.assertNotIn(SLOT_WITHHELD, out)

    def test_poisoned_scores_key_withholds_scores_blob(self):
        spec = ModelSpec(id="clean-1", tier="local", status="compatible",
                         licence="Apache-2.0",
                         endpoint="http://127.0.0.1:9999/v1",
                         scores={SECRET: 0.5})
        reg = Registry(version=1, default=None, models=[spec])
        rc, out = self._run_models(reg)
        self.assertEqual(rc, 0, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(SLOT_WITHHELD, out)

    def test_malformed_registry_error_line_is_withheld(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "models.json"
            path.write_text(json.dumps(
                {"models": [{"id": "m1", "tier": SECRET}]}))
            buf = io.StringIO()
            with mock.patch.object(models, "registry_path",
                                   return_value=path):
                with contextlib.redirect_stdout(buf):
                    rc = cli.main(["models"])
            out = buf.getvalue()
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)


class ResolveProviderListScreenTests(unittest.TestCase):
    def test_registry_list_withholds_poisoned_ids(self):
        reg = Registry(version=1, default=None, models=[
            ModelSpec(id=SECRET), ModelSpec(id="clean-1")])
        with mock.patch.object(models, "load_registry", return_value=reg):
            with self.assertRaises(RuntimeError) as ctx:
                model_eval.resolve_provider("no-such-model")
        msg = str(ctx.exception)
        self.assertNotIn(SECRET, msg)
        self.assertIn(model_eval.WITHHELD_MODEL_ID, msg)
        self.assertIn("clean-1", msg)
        self.assertIn("unknown model 'no-such-model'", msg)


class RegistryShownHelperTests(unittest.TestCase):
    def test_placeholder_value_still_echoes(self):
        self.assertEqual(
            models._registry_shown("password = replace-me-before-deploy"),
            "password = replace-me-before-deploy")

    def test_clean_value_still_echoes(self):
        self.assertEqual(models._registry_shown("'qwen3.5-4b'"),
                         "'qwen3.5-4b'")


if __name__ == "__main__":
    unittest.main()
