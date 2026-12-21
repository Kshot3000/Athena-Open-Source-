"""PLAINTEXT-KEY-1: a model key never rides plaintext off-machine.

On main 748c45c a mock opener showed _post_chat building an
http://192.0.2.10:8080 request carrying Authorization and accepting
the reply; doctor._get_json shared the gap. https, keyless http and
every loopback spelling must stay working.
"""
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import athena.doctor as doctor
import athena.llm as llm

KEY = "canary" + "key" + "0" * 8  # assembled, never a key-shaped literal
REMOTE_HTTP = ["http://192.0.2.10:8080/v1", "http://10.0.0.5:8080/v1",
               "http://model.example.com/v1", "http://[2001:db8::1]:8080/v1",
               "http://localhost.example.com/v1"]


class _Resp:
    def __init__(self, body):
        self._body = body

    def read(self, n=-1):
        return self._body

    def __enter__(self):
        return self

    def __exit__(self, *a):
        pass


def _opener(body, seen):
    class Op:
        def open(self, req, timeout=None):
            seen.append(req)
            return _Resp(body)
    return lambda url: Op()


CHAT = json.dumps({"choices": [{"message": {"content": "ok"}}]}).encode()


class PlaintextKey(unittest.TestCase):
    def test_chat_refuses_before_any_request(self):
        for url in REMOTE_HTTP:
            with self.subTest(url=url):
                seen = []
                with mock.patch.object(llm, "_opener_for",
                                       _opener(CHAT, seen)):
                    with self.assertRaises(ValueError) as ctx:
                        llm._post_chat(url, "m",
                                       [llm.Message("user", "hi")], "",
                                       token=KEY)
                self.assertEqual(seen, [])
                self.assertNotIn(KEY, str(ctx.exception))

    def test_doctor_probe_refuses_too(self):
        seen = []
        with mock.patch.object(doctor, "opener_for",
                               _opener(b'{"data": []}', seen)):
            with self.assertRaises(ValueError):
                doctor._get_json("http://192.0.2.10:8080/v1/models", 2,
                                 api_key=KEY)
        self.assertEqual(seen, [])

    def test_https_keyless_and_loopback_unchanged(self):
        cases = [("https://api.example.com/v1", KEY),
                 ("http://192.0.2.10:8080/v1", ""),
                 ("http://127.0.0.1:18434/v1", KEY),
                 ("http://127.5.0.1:8080/v1", KEY),
                 ("http://sub.localhost:8080/v1", KEY),
                 ("http://[::1]:8080/v1", KEY),
                 ("http://[::ffff:127.0.0.1]:8080/v1", KEY)]
        for url, token in cases:
            with self.subTest(url=url, keyed=bool(token)):
                seen = []
                with mock.patch.object(llm, "_opener_for",
                                       _opener(CHAT, seen)):
                    self.assertEqual(
                        llm._post_chat(url, "m",
                                       [llm.Message("user", "hi")], "",
                                       token=token), "ok")
                self.assertEqual(
                    seen[0].get_header("Authorization") is not None,
                    bool(token))

    def test_doctor_reports_the_refusal_honestly(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "models.json"
            p.write_text(json.dumps({
                "version": 1, "default": "stub",
                "models": [{"id": "stub", "model": "stub-model",
                            "tier": "local",
                            "endpoint": "http://192.0.2.10:8080/v1",
                            "api_key_env": "ATHENA_TEST_PLAINTEXT_KEY"}],
            }), encoding="utf-8")
            with mock.patch.dict(os.environ,
                                 {"ATHENA_TEST_PLAINTEXT_KEY": KEY}):
                checks = doctor.check_local_readiness(p, probe_timeout=2)
        failed = [c for c in checks if not c["ok"]]
        self.assertEqual(len(failed), 1)
        self.assertIn("plaintext http", failed[0]["detail"])
        self.assertNotIn("unreadable", failed[0]["detail"])
        self.assertNotIn(KEY, failed[0]["detail"])


if __name__ == "__main__":
    unittest.main()
