"""CLI-COUNCIL-TERMINAL-1 (#294): council must not print board
identifiers with raw control characters.

_council_shown screened council identifiers for credential
shapes only (#260). The identifiers are free-form: task id,
claimant and seat are operator arguments on claim/complete/add,
and the same fields plus leaderboard names come back from the
hand-edited council/board.json and council/submissions.jsonl on
council show. A poisoned identifier carrying ESC[31m plus a
newline printed raw on the claim/add success lines, the show
listing, the leaderboard and Board error lines - it could forge
a standalone board line. The identifiers are now displayed
through the terminal treatment: credential-shaped values are
withheld whole, control/format characters are escaped in place
via _terminal_escaped, and clean identifiers print unchanged.
_council_error escapes its surviving message the same way, so a
claimant recorded earlier cannot smuggle controls through an
error line. Complete's result text and show's title remain
recorded free text, printed as recorded; data at rest and the
Board API are untouched.
"""
import contextlib
import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli

REAL_ROOT = Path(__file__).resolve().parent.parent
SECRET_ID = "DB_PASSWORD=" + "probe294fakevalue"
WITHHELD = cli.WITHHELD_COUNCIL_VALUE
BAD_ID = "TASK\x1b[31m\nFORGED claimed by attacker"
BAD_ID_SHOWN = "TASK\\x1b[31m\\x0aFORGED claimed by attacker"


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class CouncilTerminalTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "council").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        self.board_path = self.root / "council" / "board.json"
        self.log_path = self.root / "council" / "submissions.jsonl"
        self.log_path.write_text(
            (REAL_ROOT / "council" / "submissions.jsonl").read_text())

    def tearDown(self):
        self._tmp.cleanup()

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch.object(cli, "ROOT", self.root):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_shown_helper_escapes_controls(self):
        self.assertEqual(cli._council_shown(BAD_ID), BAD_ID_SHOWN)
        self.assertEqual(cli._council_shown("TASK\u202eX"),
                         "TASK\\u202eX")
        self.assertEqual(cli._council_shown("PLAIN-1"), "PLAIN-1")

    def test_shown_helper_still_withholds_credential(self):
        self.assertEqual(cli._council_shown(SECRET_ID), WITHHELD)

    def test_add_and_claim_lines_escape_controls(self):
        rc, out = self._run(["council", "add", BAD_ID, "seat\x1b[0m",
                             "A title"])
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED", out)
        self.assertIn(f"added {BAD_ID_SHOWN} (seat: seat\\x1b[0m)",
                      out)
        # Data at rest keeps the real values.
        data = json.loads(self.board_path.read_text())
        task = [t for t in data["tasks"] if t["id"] == BAD_ID]
        self.assertEqual(len(task), 1)
        rc, out = self._run(["council", "claim", BAD_ID,
                             "eve\nFORGED"])
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertIn(f"claimed {BAD_ID_SHOWN} by eve\\x0aFORGED",
                      out)

    def test_show_escapes_board_and_leaderboard_controls(self):
        data = json.loads(self.board_path.read_text())
        data["tasks"] = [{
            "id": BAD_ID, "title": "A title", "seat": "seat\x1b[0m",
            "status": "claimed", "claimed_by": "eve\nFORGED",
            "result": ""}]
        self.board_path.write_text(json.dumps(data))
        entry = {"proposer": "mallory\x1b[31m\nFORGED",
                 "candidate": "x.py", "adopted": True,
                 "before": {}, "after": {}, "reason": "r"}
        with self.log_path.open("a") as f:
            f.write(json.dumps(entry) + "\n")
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 0, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED", out)
        self.assertIn(BAD_ID_SHOWN, out)
        self.assertIn("mallory\\x1b[31m\\x0aFORGED", out)

    def test_error_line_escapes_controls(self):
        rc, out = self._run(["council", "claim", BAD_ID, "eve"])
        self.assertEqual(rc, 2, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED", out)
        self.assertIn(f"council: no task {BAD_ID_SHOWN}", out)

    def test_recorded_claimant_controls_escape_on_contested_claim(self):
        # The claimant was recorded on the board earlier, so this
        # call did not supply it: Board's contested-claim error
        # interpolates it, and _council_error's escape of the
        # surviving message is the only screen (reviewer request).
        data = json.loads(self.board_path.read_text())
        data["tasks"] = [{
            "id": "HELD-1", "title": "A title", "seat": "muse",
            "status": "claimed", "claimed_by": "eve\x1b[31m\nFORGED",
            "result": ""}]
        self.board_path.write_text(json.dumps(data))
        rc, out = self._run(["council", "claim", "HELD-1", "muse"])
        self.assertEqual(rc, 2, out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED", out)
        self.assertIn("eve\\x1b[31m\\x0aFORGED", out)

    def test_credential_identifier_still_withheld_on_error(self):
        rc, out = self._run(["council", "claim", SECRET_ID, "eve"])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn("probe294fakevalue", out)

    def test_clean_claim_output_unchanged(self):
        rc, out = self._run(["council", "add", "CLEAN-1", "muse",
                             "A clean title"])
        self.assertEqual(rc, 0, out)
        self.assertEqual(out, "added CLEAN-1 (seat: muse)\n")
        rc, out = self._run(["council", "claim", "CLEAN-1", "muse"])
        self.assertEqual(rc, 0, out)
        self.assertEqual(out, "claimed CLEAN-1 by muse\n")


if __name__ == "__main__":
    unittest.main()
