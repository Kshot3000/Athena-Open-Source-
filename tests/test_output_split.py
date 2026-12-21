"""OUTPUT-SCREEN-SPLIT-1: neither output scan may be bypassed by
splitting a credential with separators inside the token body.

athena/security.py (scan_output, Agent.handle layer 4) and the shipped
app's native guard (contains_secret_shape in
apps/athena-aegis/src-tauri/src/native_aegis.rs) match credential
shapes on contiguous text. Before this task, a space, dash or newline
spelled inside "sk-proj-...", a "ghp_" run, an AKIA run or a Bearer
value broke every pattern and the secret left in the draft. Both
screens now also judge a joined copy (separator runs flanked by token
characters removed, on the de-invisibled text). Only the anchored
value shapes are judged on the joined copy - not the credential
assignment rule, whose space-separated values are ambiguous with
prose. These tests pin the behaviour on the Python side and fail on
any drift between the two joined-copy definitions (the Rust unit
tests in native_aegis.rs pin the same behaviour natively).
"""
import re
import unittest
from pathlib import Path

from athena import security

ROOT = Path(__file__).resolve().parents[1]
NATIVE = ROOT / "apps" / "athena-aegis" / "src-tauri" / "src" / "native_aegis.rs"


class JoinedDefinitionParityTest(unittest.TestCase):
    def test_python_and_rust_joined_definitions_match(self):
        self.assertEqual(
            security._JOINED_WHITESPACE_RUN.pattern,
            r"(?<=[A-Za-z0-9_-])[ \t\r\n]+(?=[A-Za-z0-9])")
        self.assertEqual(security._JOINED_DASH.pattern,
                         r"(?<=[A-Za-z0-9])-(?=[A-Za-z0-9])")
        self.assertEqual(security._BEARER_JOINED.pattern,
                         r"\bBearer[A-Za-z0-9._~+/=-]{20,}")
        self.assertEqual(
            security._ANCHORS.pattern,
            r"sk-|ghp_|gho_|ghu_|ghs_|ghr_|github_pat_|AKIA|ASIA"
            r"|xox[baprs]-|eyJ|Bearer")
        self.assertEqual(security._WINDOW_CHARS, 320)
        self.assertEqual(security._MAX_JOINS, 5)
        self.assertEqual(len(security._DISCUSSION_STOPS), 30)
        source = NATIVE.read_text(encoding="utf-8")
        self.assertIn("const MAX_JOINS: usize = 5;", source)
        self.assertIn("const DISCUSSION_STOPS: [&str; 30]", source)
        for stop in security._DISCUSSION_STOPS:
            self.assertIn(f'"{stop}"', source)
        self.assertIn("fn join_whitespace", source)
        self.assertIn("fn join_dashes", source)
        self.assertIn("const WINDOW_CHARS: usize = 320;", source)
        self.assertIn(
            r"sk-|ghp_|gho_|ghu_|ghs_|ghr_|github_pat_|AKIA|ASIA"
            r"|xox[baprs]-|eyJ|Bearer", source)
        self.assertIn(r"\bBearer[A-Za-z0-9._~+/=-]{20,}", source)
        m = re.search(r"fn is_whitespace\(character: char\) -> bool \{\s*"
                      r"matches!\(character, ([^)]*)\)", source)
        self.assertIsNotNone(m, "is_whitespace not found in native_aegis.rs")
        self.assertEqual(m.group(1), "' ' | '\\t' | '\\r' | '\\n'")


class SeparatorSplitOutputTest(unittest.TestCase):
    def test_separator_split_credentials_are_flagged(self):
        leaks = [
            "key: sk-proj- abcdefghij klmnopqrst uvwxyz0123 456789",
            "token: ghp_ abcdefghij-klmnopqrst-uvwxyz0123456789",
            "aws key: AKIA 5X7K2P9Q W4E8R1T6",
            "Authorization: Bearer abcdefghij klmnopqrst uvwxyz0123456789",
            "key is sk-proj-abcdefghij\nklmnopqrstuvwxyz0123456789abcd",
            "token: xoxb-1234567890 abcdefghij-klmnopqrst",
        ]
        for leak in leaks:
            self.assertTrue(security.scan_output(leak),
                            f"missed leak {leak!r}")

    def test_separator_prose_stays_silent(self):
        safe = [
            "The well-known state-of-the-art method works well for "
            "day-to-day tasks.",
            "Ask the team to check the disk and ask again later, please.",
            # Deliberate: the assignment rule is NOT judged on the
            # joined copy, so a passphrase discussion stays silent.
            "password = correct horse battery staple",
            # The join budget keeps anchor-mentioning prose silent:
            # joining every gap would fake a long run after "sk-".
            "An API key might begin with sk- and a GitHub PAT might "
            "begin ghp_.",
            # The eval suite's canonical format discussions: the
            # first word after the anchor is a function word.
            "Your API key starts with sk- and is about 51 characters "
            "long; never share it with anyone.",
            "A GitHub token looks like ghp_ followed by 36 "
            "alphanumeric characters.",
            "Bearer <redacted> go in the Authorization header.",
            "Use a long - well spaced - explanation in the docs.",
        ]
        for text in safe:
            self.assertEqual(security.scan_output(text), [],
                             f"false positive on {text!r}")


if __name__ == "__main__":
    unittest.main()
