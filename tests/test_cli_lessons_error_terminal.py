"""CLI-LESSONS-ERROR-TERMINAL-1 (#283): CLI data-error lines must
not print hand-edited data values raw.

The `lessons` branch's data-error path, `_usage_error(f"lessons:
{e}")`, embedded a lesson's raw `status`: Lesson.__post_init__
raises ValueError("unknown lesson status: {status}") for a
hand-edited journal entry, so a status carrying a credential shape
or control characters printed raw at exit 2 - on BOTH axes the
#282 listing fix had just closed for the success path. The same
`{cmd}: {e}` pattern reached the playbook validator's repr-quoted
version / route values through _make_agent (repr neutralises
control characters but prints a credential-shaped value
readably), and the demo branch through Agent.handle's recall.

Fix: the audited data-error sites (lessons, demo, eval, improve,
_make_agent, models, eval-model, eval-model-security) now build
their line through cli._data_error - the _cases_file_error belt
(#260): a finished line still carrying a credential shape gives
way whole to the withheld notice plus the exception type, and
otherwise control/format characters are escaped in place via
_terminal_escaped. Clean errors name the bad value unchanged;
data at rest is untouched. Demonstrated on main 47253104.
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


SECRET = "probe283fakevalue"

EVIL_STATUS = f"bogus\x1b[2J DB_PASSWORD={SECRET}"
ESC_STATUS = "bogus\x1b[2J"
ESC_STATUS_ESCAPED = "bogus\\x1b[2J"


def _entry(status, ts=1):
    return {
        "text": "check the server logs",
        "evidence": "eval 12/12",
        "source": "eval",
        "status": status,
        "tags": [],
        "ts": ts,
        "supersedes": "",
    }


class LessonsErrorTerminalTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "data").mkdir()
        self.path = self.root / "data" / "lessons.jsonl"
        playbook = Path(__file__).resolve().parent.parent / "data" / "playbook.json"
        self._playbook_text = playbook.read_text(encoding="utf-8")
        (self.root / "data" / "playbook.json").write_text(
            self._playbook_text, encoding="utf-8")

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

    def _write_journal(self, status):
        self.path.write_text(
            json.dumps(_entry(status)) + "\n", encoding="utf-8")

    def test_lessons_credential_status_is_withheld_whole(self):
        self._write_journal(EVIL_STATUS)
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 2, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn("\x1b", out)
        self.assertIn(cli.WITHHELD_DATA_ERROR, out)
        self.assertIn("(ValueError)", out)

    def test_lessons_control_only_status_is_escaped_in_place(self):
        self._write_journal(ESC_STATUS)
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 2, out)
        self.assertNotIn("\x1b", out)
        self.assertIn(
            f"lessons: unknown lesson status: {ESC_STATUS_ESCAPED}", out)

    def test_lessons_clean_status_error_is_unchanged(self):
        self._write_journal("bogus")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 2, out)
        self.assertIn("lessons: unknown lesson status: bogus", out)

    def test_demo_credential_status_is_withheld_whole(self):
        # Agent.handle reads the journal (recall) before work, so
        # the demo branch's error line carried the same raw status.
        self._write_journal(EVIL_STATUS)
        rc, out = self._run(["demo", "check the server logs"])
        self.assertEqual(rc, 2, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn("\x1b", out)
        self.assertIn(cli.WITHHELD_DATA_ERROR, out)

    def test_playbook_credential_version_is_withheld_whole(self):
        # _make_agent's could-not-load line quoted the playbook
        # validator's repr of the bad version: repr escapes control
        # characters but a credential-shaped value stays readable.
        pb = json.loads(self._playbook_text)
        pb["version"] = f"DB_PASSWORD={SECRET}"
        (self.root / "data" / "playbook.json").write_text(
            json.dumps(pb), encoding="utf-8")
        self.path.write_text("", encoding="utf-8")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 2, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(cli.WITHHELD_DATA_ERROR, out)
        self.assertIn("could not load Athena's data files", out)

    def test_playbook_credential_route_is_withheld_whole(self):
        pb = json.loads(self._playbook_text)
        pb["routes"] = {f"DB_PASSWORD={SECRET}": "notalist"}
        (self.root / "data" / "playbook.json").write_text(
            json.dumps(pb), encoding="utf-8")
        self.path.write_text("", encoding="utf-8")
        rc, out = self._run(["lessons"])
        self.assertEqual(rc, 2, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(cli.WITHHELD_DATA_ERROR, out)

    def test_journal_at_rest_is_untouched(self):
        line = json.dumps(_entry(EVIL_STATUS)) + "\n"
        self.path.write_text(line, encoding="utf-8")
        rc, _ = self._run(["lessons"])
        self.assertEqual(rc, 2)
        self.assertEqual(self.path.read_text(encoding="utf-8"), line)


if __name__ == "__main__":
    unittest.main()
