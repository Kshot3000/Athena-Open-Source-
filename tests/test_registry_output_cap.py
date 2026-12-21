"""GROK-OUTPUT-CAP-1: the harness caps output tokens for small local models.

On main dd45f2e, athena/llm.py _post_chat sent only {model, messages}
and the registry had no field for a cap, so a request to the bundled
Qwen3.5 4B let llama-server generate until the 4,096-token context
filled or the 900 s timeout passed. The app caps every reply at
MAX_OUTPUT_TOKENS (768) in lib.rs and ui/reasoning.mjs; the harness
battery and eval-model-security should measure the same model under the
same cap. The cap is an optional registry field: entries without it send
exactly the old body.
"""
import json
import os
import unittest
from pathlib import Path
from unittest import mock

from athena.llm import HttpProvider, LocalProvider, Message
from athena.models import (MAX_TOKENS_LIMIT, ModelSpec, build_provider,
                           load_registry)
from tests.test_llm import FakeChatServerMixin

ROOT = Path(__file__).resolve().parent.parent
LIB_RS = ROOT / "apps" / "athena-aegis" / "src-tauri" / "src" / "lib.rs"
REASONING_MJS = ROOT / "apps" / "athena-aegis" / "ui" / "reasoning.mjs"
BUNDLED_4B = "qwen3.5-4b"


def _const_after(text: str, marker: str) -> int:
    """Integer literal after `marker` up to the next ';' (no regex)."""
    start = text.index(marker) + len(marker)
    raw = text[start:text.index(";", start)]
    return int(raw.strip().lstrip("=").strip().replace("_", ""))


def _app_output_cap() -> tuple[int, int]:
    rust = _const_after(LIB_RS.read_text(encoding="utf-8"),
                        "const MAX_OUTPUT_TOKENS: i64")
    js = _const_after(REASONING_MJS.read_text(encoding="utf-8"),
                      "export const MAX_OUTPUT_TOKENS")
    return rust, js


def _spec(**extra) -> dict:
    return {"id": "cap-test", "tier": "local",
            "endpoint": "http://127.0.0.1:9/v1", "model": "m", **extra}


class ShippedRegistryCap(unittest.TestCase):
    def test_bundled_4b_entry_pins_the_apps_output_cap(self):
        rust, js = _app_output_cap()
        self.assertEqual(rust, js, "lib.rs and reasoning.mjs disagree")
        spec = next(s for s in load_registry().models if s.id == BUNDLED_4B)
        self.assertEqual(spec.max_tokens, rust)

    def test_other_shipped_entries_keep_the_old_body(self):
        # Only the small phone-tier models are capped here (the 4B
        # and, since PHONE-FAST-TIER-1, the 2B fast tier); the big
        # local models keep the server default until someone
        # measures them.
        rust, _js = _app_output_cap()
        for spec in load_registry().models:
            if spec.tier == "phone":
                self.assertEqual(spec.max_tokens, rust, spec.id)
            else:
                self.assertIsNone(spec.max_tokens, spec.id)


class WireBody(FakeChatServerMixin, unittest.TestCase):
    def _body_for(self, raw: dict) -> dict:
        spec = ModelSpec.from_dict(dict(raw, endpoint=self.base_url,
                                        api_key_env=""))
        build_provider(spec).complete([Message("user", "Task: route me")],
                                      system="sys")
        return self.httpd.last_request["body"]

    def test_bundled_4b_request_sends_max_tokens(self):
        raw = next(m for m in json.loads(
            (ROOT / "athena" / "models.json").read_text())["models"]
            if m["id"] == BUNDLED_4B)
        body = self._body_for(raw)
        self.assertEqual(body.get("max_tokens"), _app_output_cap()[0])
        self.assertEqual(body["messages"][0], {"role": "system",
                                               "content": "sys"})

    def test_entry_without_cap_sends_exactly_the_old_body(self):
        body = self._body_for(_spec())
        self.assertEqual(sorted(body), ["messages", "model"])

    def test_local_provider_kwarg(self):
        LocalProvider(name="q", model="m", base_url=self.base_url,
                      max_tokens=64).complete([Message("user", "hi")])
        self.assertEqual(self.httpd.last_request["body"]["max_tokens"], 64)

    def test_cloud_tier_entry_carries_the_cap_too(self):
        with mock.patch.dict(os.environ, {"CAP_TEST_KEY": "k"}):
            spec = ModelSpec.from_dict(_spec(tier="cloud",
                                             endpoint=self.base_url,
                                             api_key_env="CAP_TEST_KEY",
                                             max_tokens=300))
            provider = build_provider(spec)
            self.assertIsInstance(provider, HttpProvider)
            provider.complete([Message("user", "hi")])
        self.assertEqual(self.httpd.last_request["body"]["max_tokens"], 300)


class RegistryValidation(unittest.TestCase):
    def test_accepts_null_and_whole_numbers_in_range(self):
        for value, want in ((None, None), (1, 1), (768, 768),
                            (MAX_TOKENS_LIMIT, MAX_TOKENS_LIMIT)):
            raw = _spec() if value is None else _spec(max_tokens=value)
            if value is None:
                raw["max_tokens"] = None
            self.assertEqual(ModelSpec.from_dict(raw).max_tokens, want)
        self.assertIsNone(ModelSpec.from_dict(_spec()).max_tokens)

    def test_rejects_malformed_caps_with_a_clear_error(self):
        for bad in (True, False, 768.0, "768", 0, -1, MAX_TOKENS_LIMIT + 1,
                    [768], {"n": 768}):
            with self.subTest(bad=bad):
                with self.assertRaises(ValueError) as ctx:
                    ModelSpec.from_dict(_spec(max_tokens=bad))
                self.assertIn("'max_tokens'", str(ctx.exception))
                self.assertIn("cap-test", str(ctx.exception))


if __name__ == "__main__":
    unittest.main()
