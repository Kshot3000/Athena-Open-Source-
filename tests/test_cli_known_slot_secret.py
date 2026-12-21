"""CLI-KNOWN-SLOT-SECRET-1 (#253): value-specific CLI errors must
not echo a credential-shaped value supplied for a documented slot.

The #251 fix screened the unknown-argument echo and #247 screened
candidate paths, but the independent review of #252 found the same
class one slot over: lines that name the value the user supplied
for a KNOWN slot interpolated it verbatim -

- seal: "case count must be an integer, got {argv[3]!r}"
- eval-model: "unknown suite: {suite_name!r}"
- eval-model-security: "unknown split {split!r}", and the --json
  write error "{jf}: {e}" (path + raw OSError, which itself embeds
  the filename) plus the "raw replies: {jf}" success line
- eval-codefix: "unknown case id: {case_id}"

These now apply the established scan_output treatment
(_slot_value_shown / _json_write_error): a credential-shaped value
is withheld, a clean value still names itself so operators can fix
typos, and placeholder values still echo.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli


SECRET = "Sup3rS3cretValue99"
ASSIGNMENT = f"password = {SECRET}"
TOKEN = "sk-proj-" + "abcdefghijklmnopqrstuvwxyz0123456789ABCD"
WITHHELD = cli.WITHHELD_SLOT_VALUE


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class _Provider:
    name = "stub-model"
    model = "Stub-1"
    available = True
    timeout = 60.0

    def complete(self, messages, system=None):
        return "ok"


def _run(argv):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent):
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
    return rc, buf.getvalue()


class SealCaseCountTests(unittest.TestCase):
    def test_credential_case_count_is_withheld(self):
        rc, out = _run(["seal", "holdout.json", "alice", ASSIGNMENT,
                        "manifest.json"])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)
        self.assertNotIn(ASSIGNMENT, out)

    def test_clean_case_count_still_names_itself(self):
        rc, out = _run(["seal", "holdout.json", "alice", "three",
                        "manifest.json"])
        self.assertEqual(rc, 2, out)
        self.assertIn("got 'three'", out)
        self.assertNotIn(WITHHELD, out)


class EvalModelSuiteTests(unittest.TestCase):
    def test_credential_suite_is_withheld(self):
        rc, out = _run(["eval-model", "stub-model", "--suite",
                        ASSIGNMENT])
        self.assertEqual(rc, 1, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)

    def test_clean_suite_still_names_itself(self):
        rc, out = _run(["eval-model", "stub-model", "--suite", "bogus"])
        self.assertEqual(rc, 1, out)
        self.assertIn("unknown suite: 'bogus'", out)
        self.assertNotIn(WITHHELD, out)


class EvalModelSecuritySplitTests(unittest.TestCase):
    def test_credential_split_is_withheld(self):
        rc, out = _run(["eval-model-security", "stub-model",
                        "--split", TOKEN])
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(TOKEN, out)

    def test_clean_split_still_names_itself(self):
        rc, out = _run(["eval-model-security", "stub-model",
                        "--split", "sideways"])
        self.assertEqual(rc, 2, out)
        self.assertIn("unknown split 'sideways'", out)
        self.assertNotIn(WITHHELD, out)


class EvalCodefixCaseIdTests(unittest.TestCase):
    def _run_case(self, case_id):
        with tempfile.TemporaryDirectory() as td:
            cand = Path(td) / "cand.py"
            cand.write_text("x = 1\n")
            return _run(["eval-codefix", "--candidate", str(cand),
                         "--case", case_id])

    def test_credential_case_id_is_withheld(self):
        rc, out = self._run_case(ASSIGNMENT)
        self.assertEqual(rc, 2, out)
        self.assertIn(WITHHELD, out)
        self.assertNotIn(SECRET, out)

    def test_clean_case_id_still_names_itself(self):
        rc, out = self._run_case("no-such-case")
        self.assertEqual(rc, 2, out)
        self.assertIn("unknown case id: no-such-case", out)
        self.assertNotIn(WITHHELD, out)


class EvalModelSecurityJsonTests(unittest.TestCase):
    _OUT = {"model": "stub-model", "pack": "aegis-1", "split": None,
            "totals": {}, "results": []}

    def _run_json(self, target):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _StubAgent):
            with mock.patch("athena.model_eval.resolve_provider",
                            return_value=_Provider()):
                with mock.patch(
                        "athena.model_security.score_model_security",
                        return_value=dict(self._OUT)):
                    with contextlib.redirect_stdout(buf):
                        rc = cli.main(["eval-model-security", "stub-model",
                                       "--json", target])
        return rc, buf.getvalue()

    def test_unwritable_credential_target_is_withheld(self):
        with tempfile.TemporaryDirectory() as td:
            # A directory named like a credential assignment:
            # write_text raises IsADirectoryError whose default
            # string embeds the full path - both must be withheld,
            # leaving only the strerror reason.
            target = Path(td) / ASSIGNMENT
            target.mkdir()
            rc, out = self._run_json(str(target))
            self.assertEqual(rc, 2, out)
            self.assertIn("could not write --json file", out)
            self.assertIn(WITHHELD, out)
            self.assertIn("Is a directory", out)
            self.assertNotIn(SECRET, out)
            self.assertNotIn(ASSIGNMENT, out)

    def test_writable_credential_target_success_line_is_withheld(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / TOKEN
            rc, out = self._run_json(str(target))
            self.assertEqual(rc, 0, out)
            self.assertIn("raw replies:", out)
            self.assertIn(WITHHELD, out)
            self.assertNotIn(TOKEN, out)
            # The file itself is still written under its real name.
            payload = json.loads(target.read_text())
            self.assertEqual(payload["model"], "stub-model")

    def test_clean_writable_target_success_line_still_names_it(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / "raw.json"
            rc, out = self._run_json(str(target))
            self.assertEqual(rc, 0, out)
            self.assertIn(f"raw replies: {target}", out)
            self.assertNotIn(WITHHELD, out)

    def test_clean_unwritable_target_still_names_itself(self):
        with tempfile.TemporaryDirectory() as td:
            rc, out = self._run_json(td)
            self.assertEqual(rc, 2, out)
            self.assertIn("could not write --json file", out)
            self.assertIn(td, out)
            self.assertNotIn(WITHHELD, out)


class SlotValueShownHelperTests(unittest.TestCase):
    def test_placeholder_value_still_echoes(self):
        self.assertEqual(
            cli._slot_value_shown("password = replace-me-before-deploy"),
            "password = replace-me-before-deploy")

    def test_clean_value_still_echoes(self):
        self.assertEqual(cli._slot_value_shown("triage"), "triage")


if __name__ == "__main__":
    unittest.main()
