"""GROK-QWEN4B-THINKING-1: the Python harness can pin Qwen3 thinking.

The shipped app sends chat_template_kwargs.enable_thinking=false for the
bundled Qwen3.5 4B (lib.rs chat_request_body; PHONE-1 rule: routing keeps
thinking off). The Python provider sent nothing, so batteries against
qwen3.5-4b measured a thinking 4B the product never runs. No GPU here:
these tests use the fake HTTP server only, never a real model.
"""
import json
import re
import unittest
from pathlib import Path

from athena.llm import LocalProvider, Message
from athena.models import ModelSpec, build_provider, load_registry
from tests.test_llm import FakeChatServerMixin

ROOT = Path(__file__).resolve().parent.parent


class ProviderWireTests(FakeChatServerMixin, unittest.TestCase):
    def _body(self, **kw):
        p = LocalProvider(name="q", model="m", base_url=self.base_url, **kw)
        p.complete([Message("user", "hi")])
        return self.httpd.last_request["body"]

    def test_false_is_sent_as_chat_template_kwargs(self):
        self.assertEqual(self._body(enable_thinking=False)
                         ["chat_template_kwargs"], {"enable_thinking": False})

    def test_true_is_sent(self):
        self.assertEqual(self._body(enable_thinking=True)
                         ["chat_template_kwargs"], {"enable_thinking": True})

    def test_unset_sends_nothing(self):
        self.assertNotIn("chat_template_kwargs", self._body())

    def test_registry_spec_reaches_the_wire(self):
        spec = ModelSpec(id="q", tier="phone", endpoint=self.base_url,
                         model="m", enable_thinking=False)
        build_provider(spec).complete([Message("user", "hi")])
        self.assertEqual(
            self.httpd.last_request["body"]["chat_template_kwargs"],
            {"enable_thinking": False})


class RegistryTests(unittest.TestCase):
    def test_shipped_4b_pins_thinking_off(self):
        reg = load_registry()
        by_id = {m.id: m for m in reg.models}
        self.assertIs(by_id["qwen3.5-4b"].enable_thinking, False)
        self.assertIs(build_provider(by_id["qwen3.5-4b"]).enable_thinking,
                      False)

    def test_other_entries_send_nothing(self):
        # The thinking switch belongs to the phone tier: both phone
        # entries pin it off (the 2B fast tier since
        # PHONE-FAST-TIER-1, 2026-12-08); every local entry leaves
        # it unset and sends nothing.
        for m in load_registry().models:
            if m.tier == "phone":
                self.assertIs(m.enable_thinking, False, m.id)
            else:
                self.assertIsNone(m.enable_thinking, m.id)

    def test_malformed_values_are_rejected(self):
        for bad in ("false", 0, 1, [], {}):
            with self.assertRaisesRegex(ValueError, "enable_thinking"):
                ModelSpec.from_dict({"id": "x", "enable_thinking": bad})

    def test_null_and_absent_are_unset(self):
        self.assertIsNone(ModelSpec.from_dict({"id": "x"}).enable_thinking)
        self.assertIsNone(ModelSpec.from_dict(
            {"id": "x", "enable_thinking": None}).enable_thinking)

    def test_bool_round_trip(self):
        for v in (True, False):
            self.assertIs(ModelSpec.from_dict(
                {"id": "x", "enable_thinking": v}).enable_thinking, v)


class RustParityTests(unittest.TestCase):
    def test_app_sends_the_same_field_name_and_off_default(self):
        # Source pin against lib.rs chat_request_body: same JSON key
        # path, and the bundled runtime default is thinking off.
        src = (ROOT / "apps/athena-aegis/src-tauri/src/lib.rs").read_text(
            encoding="utf-8")
        # PHONE-SPEED-1: chat_request_body delegates to chat_request_body_for.
        body = src[src.index("fn chat_request_body_for"):]
        body = body[:body.index("\n}\n")]
        self.assertIn('"chat_template_kwargs"', body)
        self.assertIn('json!({"enable_thinking": false})', body)
        wire = json.dumps({"chat_template_kwargs": {"enable_thinking": False}})
        self.assertEqual(re.sub(r"\s", "", wire),
                         '{"chat_template_kwargs":{"enable_thinking":false}}')


if __name__ == "__main__":
    unittest.main()
