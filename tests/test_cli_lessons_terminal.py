"""CLI-LESSONS-TERMINAL-1 (#282): `athena lessons` must not print
journal control characters raw.

LESSONS-SECRET-1 screened the lessons listing for the credential
axis only: a credential-shaped journal line is withheld whole, but
text/evidence carrying terminal control characters passed through
verbatim. Demonstrated on main 3f68f6b7 with a hand-edited journal
entry whose text carried ESC[2J plus a newline forging a second
lesson line, and whose evidence carried an OSC-8 hyperlink and
U+202E: all reached stdout raw at rc 0 - the #276/#278/#280 class
on the lessons surface. The listing now escapes control/format
characters (Cc/Cf/Cs/Zl/Zp) in place via cli._terminal_escaped
after the credential withhold: clean lessons print unchanged,
credential-shaped lessons are still withheld whole, and the
journal at rest is untouched. Display only.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.agent import Agent
from athena.memory import WITHHELD_LESSON


SECRET = "Gallop-9142-xqzv"

EVIL_TEXT = "check logs\x1b[2J\n- forged lesson line"
EVIL_TEXT_ESCAPED = "check logs\\x1b[2J\\x0a- forged lesson line"
EVIL_EVIDENCE = "eval \x1b]8;;https://example.invalid\x07link\u202e"
EVIL_EVIDENCE_ESCAPED = "eval \\x1b]8;;https://example.invalid\\x07link\\u202e"


def _entry(text, evidence, ts=1):
    return {
        "text": text,
        "evidence": evidence,
        "source": "eval",
        "status": "verified",
        "tags": [],
        "ts": ts,
        "supersedes": "",
    }


class LessonsCliTerminalTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "data").mkdir()
        self.path = self.root / "data" / "lessons.jsonl"
        playbook = Path(__file__).resolve().parent.parent / "data" / "playbook.json"
        (self.root / "data" / "playbook.json").write_text(
            playbook.read_text(encoding="utf-8"), encoding="utf-8")

    def tearDown(self):
        self._tmp.cleanup()

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "ROOT", self.root), \
                mock.patch.object(cli, "Agent",
                                  lambda root=None: Agent(root=self.root)):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_text_control_characters_are_escaped_in_place(self):
        self.path.write_text(
            json.dumps(_entry(EVIL_TEXT, "eval 12/12")) + "\n",
            encoding="utf-8")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertIn(EVIL_TEXT_ESCAPED, out)
        # The forged second line never becomes a standalone line.
        self.assertNotIn("\n- forged", out)
        self.assertEqual(out.count("\n"), 1)

    def test_evidence_control_characters_are_escaped_in_place(self):
        self.path.write_text(
            json.dumps(_entry("check the server logs", EVIL_EVIDENCE)) + "\n",
            encoding="utf-8")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\x07", out)
        self.assertNotIn("\u202e", out)
        self.assertIn(EVIL_EVIDENCE_ESCAPED, out)

    def test_clean_lesson_prints_unchanged(self):
        self.path.write_text(
            json.dumps(_entry("check the server logs",
                              "eval 12/12")) + "\n",
            encoding="utf-8")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 0, out)
        self.assertIn("- check the server logs  [evidence: eval 12/12]", out)

    def test_credential_shaped_lesson_still_withheld_whole(self):
        # Both axes on one line: the credential withhold wins, so
        # neither the secret nor its control characters print.
        evil = _entry(f"check logs\x1b[2J DB_PASSWORD={SECRET}",
                      "eval 12/12")
        self.path.write_text(json.dumps(evil) + "\n", encoding="utf-8")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 0, out)
        self.assertIn(WITHHELD_LESSON, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn("\x1b", out)

    def test_journal_at_rest_is_untouched(self):
        line = json.dumps(_entry(EVIL_TEXT, EVIL_EVIDENCE)) + "\n"
        self.path.write_text(line, encoding="utf-8")
        rc, _ = self._run(["lessons"])
        self.assertEqual(rc, 0)
        self.assertEqual(self.path.read_text(encoding="utf-8"), line)


if __name__ == "__main__":
    unittest.main()
