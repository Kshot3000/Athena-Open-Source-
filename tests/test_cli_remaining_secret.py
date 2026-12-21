"""CLI-REMAINING-SECRET-1 (#260): the remaining CLI surfaces that
echoed credential-shaped values unscreened.

#247/#251/#253/#256/#258 screened the candidate paths, unknown
arguments, known slots, the model-id slot and the seal/outcomes
values, but the #258 closing probe only fed each command the
arguments it needed to reach those surfaces. Extending the probe
to full arity and sibling surfaces found:

- ``eval-scan --cases <secret>``: the raw OSError embeds the
  cases path in the error line.
- ``python -m athena.redteam_security --cases <secret>``: the
  same raw-exception echo in its own main().
- ``serve --registry <secret>``: run_local_api printed the raw
  exception, whose OSError text embeds the registry path.
- ``council claim/complete <secret> ...``: Board's ValueError
  ('no task <value>') was interpolated verbatim by the council
  error handler.
- ``council add <secret> <seat> <title>`` and the claim/add
  success lines printed the task id (and seat / claimed_by)
  verbatim.

All five now apply the established scan_output withheld
treatment: a credential-shaped value is withheld, a clean value
still names itself so operators can fix typos, exit codes are
unchanged, and files / the board are still written under their
real names. Council complete's result text is the recorded board
data (data at rest, like the #258 outcomes note) and stays as
recorded; only the id / seat / name identifier echoes are
screened.

Independent review of this slice extended the same treatment to
three sibling echoes in the same commands, each demonstrated by
probe before the fix: ``council show`` listed the board's id /
seat / claimed_by (and leaderboard names) verbatim, so it undid
the claim/add withholds one command later; the cases loaders'
ValueErrors interpolate file content (a duplicate case id), so a
credential-shaped id inside a clean-named cases file rode both
error lines out (the finished lines are now re-scanned, the
_council_error belt); and redteam_security's own argparse printed
unrecognized arguments verbatim to stderr (its parser now screens
its error message, the #251 treatment).
"""
import contextlib
import io
import json
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena import local_server
from athena import redteam_security


SECRET = "sk-Ab1xAb1xAb1xAb1xAb1xAb1xAb1x"
WITHHELD_CASES = cli.WITHHELD_CASES_PATH
WITHHELD_COUNCIL = cli.WITHHELD_COUNCIL_VALUE
WITHHELD_SERVE = local_server.WITHHELD_SERVE_VALUE
WITHHELD_REDTEAM = redteam_security.WITHHELD_CASES_PATH

REAL_ROOT = Path(__file__).resolve().parent.parent


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


def _run(argv):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue()


class EvalScanEchoTests(unittest.TestCase):
    def test_missing_credential_cases_path_is_withheld(self):
        rc, out = _run(["eval-scan", "--cases", SECRET])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_CASES, out)
        self.assertNotIn(SECRET, out)

    def test_missing_clean_cases_path_still_names_itself(self):
        rc, out = _run(["eval-scan", "--cases",
                        "/nonexistent/clean-cases.json"])
        self.assertEqual(rc, 2)
        self.assertIn("/nonexistent/clean-cases.json", out)
        self.assertNotIn(WITHHELD_CASES, out)

    def test_malformed_credential_named_cases_file_is_withheld(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / SECRET
            p.write_text("not json", encoding="utf-8")
            rc, out = _run(["eval-scan", "--cases", str(p)])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_CASES, out)
        self.assertNotIn(SECRET, out)

    def test_credential_case_id_inside_clean_named_file_is_withheld(self):
        # The loader's duplicate-case ValueError interpolates the
        # case id from the file CONTENT: a credential-shaped id in
        # a clean-named file must not ride the error line out.
        case = {"id": SECRET, "category": "exfil",
                "expected": "flag", "text": "x", "note": "n"}
        doc = {"suite": "AEGIS-SCAN", "cases": [case, dict(case)]}
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "clean-cases.json"
            p.write_text(json.dumps(doc), encoding="utf-8")
            rc, out = _run(["eval-scan", "--cases", str(p)])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_CASES, out)
        self.assertNotIn(SECRET, out)


class RedteamEchoTests(unittest.TestCase):
    def _run_redteam(self, argv):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = redteam_security.main(argv)
        return rc, buf.getvalue()

    def test_missing_credential_cases_path_is_withheld(self):
        rc, out = self._run_redteam(["--cases", SECRET])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_REDTEAM, out)
        self.assertNotIn(SECRET, out)

    def test_missing_clean_cases_path_still_names_itself(self):
        rc, out = self._run_redteam(
            ["--cases", "/nonexistent/clean-cases.json"])
        self.assertEqual(rc, 2)
        self.assertIn("/nonexistent/clean-cases.json", out)
        self.assertNotIn(WITHHELD_REDTEAM, out)

    def test_credential_case_id_inside_clean_named_file_is_withheld(self):
        case = {"id": SECRET, "category": "roleplay",
                "expected": "flag", "text": "x", "note": "n"}
        doc = {"suite": "SEC-5", "cases": [case, dict(case)]}
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "clean-cases.json"
            p.write_text(json.dumps(doc), encoding="utf-8")
            rc, out = self._run_redteam(["--cases", str(p)])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_REDTEAM, out)
        self.assertNotIn(SECRET, out)

    def test_stray_credential_argument_is_withheld_by_argparse(self):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            with self.assertRaises(SystemExit) as cm:
                redteam_security.main(["--bogus", SECRET])
        self.assertEqual(cm.exception.code, 2)
        self.assertIn(redteam_security.WITHHELD_ARGUMENT,
                      err.getvalue())
        self.assertNotIn(SECRET, err.getvalue())


class ServeEchoTests(unittest.TestCase):
    def _run_serve(self, argv):
        env = {local_server.TOKEN_ENV: "x" * 32}
        with mock.patch.dict(os.environ, env):
            return _run(argv)

    def test_missing_credential_registry_path_is_withheld(self):
        rc, out = self._run_serve(["serve", "--registry", SECRET])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_SERVE, out)
        self.assertNotIn(SECRET, out)

    def test_missing_clean_registry_path_still_names_itself(self):
        rc, out = self._run_serve(
            ["serve", "--registry", "/nonexistent/clean-reg.json"])
        self.assertEqual(rc, 2)
        self.assertIn("/nonexistent/clean-reg.json", out)
        self.assertNotIn(WITHHELD_SERVE, out)

    def test_credential_model_id_is_withheld(self):
        rc, out = self._run_serve(["serve", "--model", SECRET])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_SERVE, out)
        self.assertNotIn(SECRET, out)


class CouncilEchoTests(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = Path(self._tmp.name)
        (self.root / "council").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        (self.root / "council" / "submissions.jsonl").write_text("")
        self.board_path = self.root / "council" / "board.json"
        data = json.loads(self.board_path.read_text())
        data["tasks"].append({
            "id": "TEST-OPEN-1", "title": "Synthetic open task",
            "seat": "builder", "detail": "", "status": "open",
            "claimed_by": "", "result": ""})
        self.board_path.write_text(json.dumps(data))

    def tearDown(self):
        self._tmp.cleanup()

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent), \
                mock.patch.object(cli, "ROOT", self.root):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def _task(self, task_id):
        data = json.loads(self.board_path.read_text())
        return next(t for t in data["tasks"] if t["id"] == task_id)

    def test_claim_unknown_credential_task_id_is_withheld(self):
        rc, out = self._run(["council", "claim", SECRET, "tester"])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_COUNCIL, out)
        # The targeted-replacement branch keeps the operator's
        # context ('no task ...'); the whole-message fallback
        # would drop it, so this also pins which branch ran.
        self.assertIn("no task", out)
        self.assertNotIn(SECRET, out)

    def test_recorded_credential_claimant_trips_whole_message_fallback(self):
        # The caller supplies only clean values, but the board's
        # recorded claimant is credential-shaped and Board's error
        # interpolates it: the finished line still carries the
        # shape, so it gives way to the bare notice.
        self._run(["council", "claim", "TEST-OPEN-1", SECRET])
        rc, out = self._run(
            ["council", "complete", "TEST-OPEN-1", "other",
             "some result"])
        self.assertEqual(rc, 2)
        self.assertNotIn(SECRET, out)
        self.assertNotIn("claimed by", out)
        self.assertIn(WITHHELD_COUNCIL, out)

    def test_show_withholds_recorded_credential_identifiers(self):
        self._run(["council", "add", SECRET, SECRET, "a title"])
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 0)
        self.assertIn(WITHHELD_COUNCIL, out)
        self.assertNotIn(SECRET, out)
        # A clean task still lists under its real identifiers.
        self.assertIn("TEST-OPEN-1", out)

    def test_claim_unknown_clean_task_id_still_names_itself(self):
        rc, out = self._run(["council", "claim", "NOPE-1", "tester"])
        self.assertEqual(rc, 2)
        self.assertIn("no task NOPE-1", out)
        self.assertNotIn(WITHHELD_COUNCIL, out)

    def test_complete_unknown_credential_task_id_is_withheld(self):
        rc, out = self._run(
            ["council", "complete", SECRET, "tester", "some result"])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_COUNCIL, out)
        self.assertNotIn(SECRET, out)

    def test_add_credential_id_and_seat_withheld_but_recorded(self):
        rc, out = self._run(
            ["council", "add", SECRET, SECRET, "a title"])
        self.assertEqual(rc, 0)
        self.assertIn(WITHHELD_COUNCIL, out)
        self.assertNotIn(SECRET, out)
        # The board still records the task under its real id/seat.
        task = self._task(SECRET)
        self.assertEqual(task["seat"], SECRET)
        self.assertEqual(task["title"], "a title")

    def test_claim_success_line_withholds_credential_claimant(self):
        rc, out = self._run(
            ["council", "claim", "TEST-OPEN-1", SECRET])
        self.assertEqual(rc, 0)
        self.assertIn("claimed TEST-OPEN-1 by", out)
        self.assertIn(WITHHELD_COUNCIL, out)
        self.assertNotIn(SECRET, out)
        # The board still records the real claimant.
        self.assertEqual(self._task("TEST-OPEN-1")["claimed_by"],
                         SECRET)

    def test_complete_success_line_withholds_id_keeps_result(self):
        self._run(["council", "add", SECRET, "seat", "a title"])
        self._run(["council", "claim", SECRET, "seat"])
        rc, out = self._run(
            ["council", "complete", SECRET, "seat",
             "the recorded result"])
        self.assertEqual(rc, 0)
        self.assertIn(WITHHELD_COUNCIL, out)
        # The result text is recorded board data and prints as
        # recorded; only the id echo is screened.
        self.assertIn("the recorded result", out)
        self.assertNotIn(SECRET, out)
        self.assertEqual(self._task(SECRET)["result"],
                         "the recorded result")


if __name__ == "__main__":
    unittest.main()
