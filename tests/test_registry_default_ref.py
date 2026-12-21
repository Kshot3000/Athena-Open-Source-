"""REGISTRY-DEFAULT-1: the registry's ``default`` must NAME an entry.

CLI-REGISTRY-1 validated the default's TYPE (null or a non-blank
string) and the entries' ids (unique), but never the CROSS-
REFERENCE between them, so a hand-edited athena/models.json with
``default`` naming no entry loaded cleanly:

- ``python3 -m athena models`` printed the dangling name as
  Athena's bundled default at rc 0 - the product's own verdict
  line claiming a default model that does not exist;
- ``python3 -m athena eval-model <that name>`` answered
  "unknown model" - two consumers resolving the same field
  inconsistently, the exact defect CLI-REGISTRY-1 fixed for
  duplicate ids (resolve_provider took the first entry,
  registry_providers the last).

Observed 2026-11-19 in a scratch copy. The fix is in
athena/models.py: load_registry requires a non-null default to
name an existing entry, normalised to ValueError like every
other registry shape error; the CLI surfaces that read the
registry already catch ValueError (models / eval-model /
eval-model-security / _make_agent), so they answer one error
line + return 2. Valid paths unchanged: the shipped registry's
default (qwen3.5-4b) resolves, a null default loads, and a
bundled-status entry that is NOT the registry default stays
legal (qwen3.5-4b is the product default and the phone tier's bundled
model; bundled is a per-tier status, per DOCS-12).
"""
import json
import tempfile
import unittest
from pathlib import Path

from athena.models import load_registry

BASE_ENTRY = {
    "id": "bench", "name": "Bench", "tier": "local",
    "endpoint": "http://127.0.0.1:9/v1", "model": "bench-1",
    "api_key_env": "", "timeout": 60, "licence": "Apache-2.0",
    "size": "1B", "quant": "Q4", "scores": None,
    "status": "compatible",
}


def _registry(data):
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "models.json"
        p.write_text(json.dumps(data))
        return load_registry(p)


def _doc(default, entries):
    return {"version": 1, "default": default, "models": entries}


class RegistryDefaultRefTests(unittest.TestCase):
    def test_dangling_default_is_value_error_naming_it(self):
        with self.assertRaises(ValueError) as ctx:
            _registry(_doc("no-such-model", [BASE_ENTRY]))
        self.assertIn("no-such-model", str(ctx.exception))

    def test_default_with_empty_registry_is_value_error(self):
        with self.assertRaises(ValueError):
            _registry(_doc("bench", []))

    def test_default_naming_an_entry_loads(self):
        reg = _registry(_doc("bench", [BASE_ENTRY]))
        self.assertEqual(reg.default, "bench")

    def test_null_default_loads(self):
        reg = _registry(_doc(None, [BASE_ENTRY]))
        self.assertIsNone(reg.default)

    def test_bundled_entry_that_is_not_the_default_stays_legal(self):
        phone = {**BASE_ENTRY, "id": "phone-bench", "tier": "phone",
                 "status": "bundled"}
        reg = _registry(_doc("bench", [BASE_ENTRY, phone]))
        self.assertEqual(reg.default, "bench")

    def test_shipped_registry_default_resolves(self):
        reg = load_registry()
        self.assertIsNotNone(reg.default)
        self.assertIn(reg.default, [m.id for m in reg.models])


if __name__ == "__main__":
    unittest.main()
