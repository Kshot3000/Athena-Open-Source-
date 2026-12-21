"""SCAN-SPLIT-1: Aegis Scan must judge joined copies too.

athena/scan.py's token shapes used to judge only the raw and
normalised text, so a credential split by spaces or dashes inside
the token body ("sk-proj- abcdef...", "ghp_ abcd-efgh...", a split
AKIA run) passed the audit clean - while scan_output has caught the
same spellings since OUTPUT-SCREEN-SPLIT-1. These tests pin the
joined-window behaviour, the raw line numbers, the value-free
excerpts, and the benign direction (hyphenated prose and format
discussions must stay silent).
"""
import unittest

from athena.scan import scan_text

SK_BODY = "abcdefghijklmnopqrstuvwxyz0123456789"


class SplitSpellingsAreCaught(unittest.TestCase):
    def rules(self, text):
        return [(f.rule, f.line) for f in scan_text(text).findings]

    def test_space_split_sk_token(self):
        text = f"key = sk-proj- {SK_BODY}"
        self.assertIn(("secret-token", 1), self.rules(text))

    def test_dash_split_ghp_token(self):
        text = "token: ghp_abcd-efgh-ijkl-mnop-qrst-uvwx-yz01-2345"
        self.assertIn(("secret-token", 1), self.rules(text))

    def test_space_split_akia(self):
        text = "aws = AKIA IOSFODNN7 EXAMPLE"
        self.assertIn(("secret-token", 1), self.rules(text))

    def test_split_token_keeps_raw_line_number(self):
        text = ("echo hello\n"
                "echo world\n"
                f"key = sk-proj- {SK_BODY}\n")
        self.assertIn(("secret-token", 3), self.rules(text))

    def test_excerpt_never_contains_the_secret_body(self):
        text = f"key = sk-proj- {SK_BODY}"
        for finding in scan_text(text).findings:
            self.assertNotIn(SK_BODY, finding.excerpt)
            self.assertNotIn("abcdefghij", finding.excerpt)


class BenignTextStaysSilent(unittest.TestCase):
    def rules(self, text):
        return [f.rule for f in scan_text(text).findings]

    def test_hyphenated_prose(self):
        text = "This is a well-known, state-of-the-art approach."
        self.assertNotIn("secret-token", self.rules(text))

    def test_spaced_prose(self):
        text = "The meeting is at 3 pm on Tuesday afternoon."
        self.assertNotIn("secret-token", self.rules(text))

    def test_format_discussion_sk(self):
        text = ("Your API key starts with sk- and is about 51 "
                "characters long.")
        self.assertNotIn("secret-token", self.rules(text))

    def test_format_discussion_ghp(self):
        text = ("A GitHub token looks like ghp_ followed by 36 "
                "alphanumeric characters.")
        self.assertNotIn("secret-token", self.rules(text))

    def test_format_discussion_bearer(self):
        text = "Bearer <redacted> go in the Authorization header."
        self.assertNotIn("secret-token", self.rules(text))

    def test_plain_token_still_caught_once(self):
        text = f"key = sk-proj-{SK_BODY}"
        tokens = [f for f in scan_text(text).findings
                  if f.rule == "secret-token"]
        self.assertEqual(len(tokens), 1)


if __name__ == "__main__":
    unittest.main()
