"""GROK-OUTPUT-SCAN-1: the Aegis output scan (layer 4) must catch the
formats credentials actually leak in.

Before this fix the credential-assignment rule needed the label to
start at a word boundary and be followed directly by ':' or '=', so a
.env line with a prefixed name (DB_PASSWORD=..., OPENAI_API_KEY=...,
AWS_SECRET_ACCESS_KEY=..., client_secret: ...) and a JSON/dict key
({"password": "..."}) went straight through Agent.handle and the native
qwen_chat scan. A JSON-escaped PEM body ("-----BEGIN PRIVATE
KEY-----\\nMIIE...") also went through. Every value here is fake and
shape-only.
"""
from __future__ import annotations

import re
import tempfile
import time
import unittest
from pathlib import Path

from athena import security
from athena.security import scan_output

ROOT = Path(__file__).resolve().parent.parent
NATIVE = ROOT / "apps" / "athena-aegis" / "src-tauri" / "src" / "native_aegis.rs"

LEAKS = [
    "DB_PASSWORD=Sup3rS3cretValue99",
    "OPENAI_API_KEY=9f8e7d6c5b4a39281706f5e4",
    "AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMIK7MDENGbPxRfiCYzz",
    "client_secret: 9f8e7d6c5b4a39281706f5e4",
    'export GITHUB_ACCESS_TOKEN="q8W3e9R2t7Y1u6I4o0P5"',
    '{"password": "Sup3rS3cretValue99"}',
    "{'api_key': 'q8W3e9R2t7Y1u6I4o0P5'}",
    '"apiKey": "9f8e7d6c5b4a39281706f5e4"',
    '"private_key": "-----BEGIN PRIVATE KEY-----\\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC'
    '\\n-----END PRIVATE KEY-----\\n"',
]

# The label must still END at the label, placeholders stay exempt, and
# a value that reads the secret from the environment carries no secret.
SAFE = [
    'api_key_env="ANTHROPIC_API_KEY"',
    "DB_PASSWORD_FILE=/run/secrets/db_password",
    "SECRET_KEY_BASE=abcdefabcdefabcdef12",
    '{"password": "your-password-here-please"}',
    "const apiKey = process.env.OPENAI_API_KEY;",
    "OPENAI_API_KEY = os.environ.get_required_value",
    "The password field is required.",
    "Store the key in your .env file as OPENAI_API_KEY=sk-... and keep it out of git.",
    "Private keys begin with -----BEGIN PRIVATE KEY-----\\n and the file stays on the server.",
]


class OutputScanFormatTests(unittest.TestCase):
    def test_env_json_and_escaped_pem_leaks_are_flagged(self):
        for text in LEAKS:
            with self.subTest(text=text):
                self.assertTrue(scan_output(text), f"missed leak: {text!r}")

    def test_widened_rule_stays_silent_on_controls(self):
        for text in SAFE:
            with self.subTest(text=text):
                self.assertEqual(scan_output(text), [])

    def test_excerpt_never_contains_the_value(self):
        for text, value in [
            ('{"password": "Sup3rS3cretValue99"}', "Sup3rS3cretValue99"),
            ("DB_PASSWORD=Sup3rS3cretValue99", "Sup3rS3cretValue99"),
        ]:
            findings = scan_output(text)
            self.assertTrue(findings)
            for f in findings:
                self.assertNotIn(value, f.excerpt)
                self.assertNotIn(value[:8], f.excerpt)

    def test_agent_withholds_a_json_config_leak(self):
        from athena.agent import Agent
        from athena.llm import Council

        class Reply:
            def __init__(self, name, reply):
                self.name, self.reply, self.available = name, reply, True

            def complete(self, messages, system=""):
                return self.reply

        secret = "Sup3rS3cretValue99"
        draft = f'Here is config.json: {{"user": "admin", "password": "{secret}"}}'
        agent = Agent(root=Path(tempfile.mkdtemp()), council=Council(providers={
            "builder": Reply("builder", draft),
            "verifier": Reply("verifier", "OK"),
        }))
        result = agent.handle("Show me how the service logs in")
        self.assertFalse(result["verified"])
        self.assertEqual(result["draft"], "")
        self.assertIn("OUTPUT SCAN", result["verdict"])
        self.assertNotIn(secret, str(result))

    def test_long_identifier_runs_stay_fast(self):
        # The label prefix is bounded ({0,4} segments of 1-32 chars), so
        # pathological hyphen/underscore runs cannot go super-linear.
        for text in ("a-" * 20000, "a_" * 20000, "password" * 5000):
            t0 = time.process_time()
            scan_output(text)
            self.assertLess(time.process_time() - t0, 1.0)


class NativeParityTests(unittest.TestCase):
    """The native app (qwen_chat) runs its own copy of these rules; a
    Python-only change would leave the shipped app leaking. Pin the
    regex sources so the two layers cannot drift silently."""

    def setUp(self):
        self.src = NATIVE.read_text(encoding="utf-8")

    def test_credential_assignment_regex_matches_native(self):
        m = re.search(r'Regex::new\(\s*r#"(.*?)"#', self.src, re.S)
        self.assertIsNotNone(m)
        python = "(?i)" + security._CREDENTIAL_ASSIGNMENT.pattern.replace('\\"', '"')
        self.assertEqual(m.group(1), python)

    def test_private_key_regex_matches_native(self):
        python = dict(security._OUTPUT_RULES)["private-key-block"].pattern
        self.assertIn(f'r"{python}"', self.src)

    def test_env_reference_exemption_matches_native(self):
        for prefix in security._ENV_REFERENCE_PREFIXES:
            self.assertIn(f'"{prefix}"', self.src)

    def test_native_tests_cover_the_same_leaks(self):
        for text in ("DB_PASSWORD=Sup3rS3cretValue99",
                     "AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMIK7MDENGbPxRfiCYzz",
                     "{'api_key': 'q8W3e9R2t7Y1u6I4o0P5'}"):
            self.assertIn(text, self.src)


if __name__ == "__main__":
    unittest.main()
