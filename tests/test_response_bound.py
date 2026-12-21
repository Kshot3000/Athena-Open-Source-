"""RESPONSE-BOUND-1: model-server success bodies are read bounded.

Error bodies were already bounded (runtime_errors); a runaway or
wrong server answering 200 could stream an endless chat or /models
body into memory before any JSON check ran. Caps are patched small
here so the tests stay fast; the shipped values are asserted sane.
"""
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import athena.doctor as doctor
import athena.llm as llm


class _Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()


class ReadBounded(unittest.TestCase):
    def test_at_cap_succeeds_one_byte_more_raises(self):
        self.assertEqual(llm.read_bounded(io.BytesIO(b"x" * 10), 10),
                         b"x" * 10)
        with self.assertRaisesRegex(ValueError, "exceeded 10 bytes"):
            llm.read_bounded(io.BytesIO(b"x" * 11), 10)

    def test_shipped_caps_are_generous_but_finite(self):
        # Bundled models cap output at 768 tokens, the registry at
        # 131072; the byte caps must never clip a legitimate reply.
        self.assertGreaterEqual(llm.MAX_RESPONSE_BYTES, 8 * 1024 * 1024)
        self.assertGreaterEqual(doctor.MAX_MODELS_BYTES, 1024 * 1024)
        self.assertLess(doctor.MAX_MODELS_BYTES, llm.MAX_RESPONSE_BYTES)


class ChatBound(unittest.TestCase):
    def _post(self, body, cap):
        opener = mock.Mock()
        opener.open.return_value = _Resp(body)
        with mock.patch.object(llm, "_opener_for", return_value=opener), \
                mock.patch.object(llm, "MAX_RESPONSE_BYTES", cap):
            return llm._post_chat("http://127.0.0.1:9/v1", "m",
                                  [llm.Message("user", "hi")], "")

    def test_over_cap_chat_is_the_provider_error_type(self):
        body = json.dumps({"choices": [{"message": {
            "content": "x" * 500}}]}).encode()
        with self.assertRaisesRegex(RuntimeError, "exceeded 100 bytes"):
            self._post(body, 100)

    def test_normal_chat_unchanged(self):
        body = json.dumps({"choices": [{"message": {
            "content": "ready"}}]}).encode()
        self.assertEqual(self._post(body, 10_000), "ready")


class DoctorBound(unittest.TestCase):
    def _checks(self, body, cap):
        with tempfile.TemporaryDirectory() as d:
            reg = Path(d) / "models.json"
            reg.write_text(json.dumps({
                "version": 1, "default": "stub",
                "models": [{"id": "stub", "model": "stub-model",
                            "tier": "local",
                            "endpoint": "http://127.0.0.1:9/v1"}],
            }), encoding="utf-8")
            opener = mock.Mock()
            opener.open.return_value = _Resp(body)
            with mock.patch.object(doctor, "opener_for",
                                   return_value=opener), \
                    mock.patch.object(doctor, "MAX_MODELS_BYTES", cap):
                return doctor.check_local_readiness(reg, probe_timeout=5)

    def test_over_cap_models_fails_plainly_not_nothing_answered(self):
        checks = self._checks(b'{"data": [' + b" " * 500 + b"]}", 100)
        failed = [c for c in checks if not c["ok"]]
        self.assertEqual(failed[0]["name"], "server answers")
        self.assertIn("exceeded 100 bytes", failed[0]["detail"])
        self.assertNotIn("nothing answered", failed[0]["detail"])

    def test_non_json_models_is_unreadable_not_nothing_answered(self):
        checks = self._checks(b"<html>not a model server</html>", 10_000)
        failed = [c for c in checks if not c["ok"]]
        self.assertEqual(failed[0]["name"], "server answers")
        self.assertIn("unreadable", failed[0]["detail"])
        self.assertNotIn("nothing answered", failed[0]["detail"])


if __name__ == "__main__":
    unittest.main()
