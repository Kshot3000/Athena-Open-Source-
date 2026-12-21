"""CLI-SEAL-SECRET-1 (#258): seal / seal-verify and the outcomes
CLI must not echo credential-shaped values unscreened.

#247/#251/#253/#256 screened the candidate paths, unknown
arguments, known slots and the model-id slot, but the closing
probe only fed two arguments per command, so the larger-arity
seal commands were never reached:

- ``seal`` read the holdout through a raw OSError (whose text
  embeds the filename), printed the same raw error for a failed
  manifest write, and printed the author, round id and
  manifest-out path verbatim on its success line.
- ``seal-verify`` printed the raw exception for either file.
- ``python -m athena.outcomes`` let argparse echo the offending
  token (``invalid choice: '<value>'``) and interpolated raw
  exceptions, whose OSError text embeds the --ledger path.

All four surfaces now apply the established scan_output withheld
treatment: a credential-shaped value is withheld, a clean value
still names itself so operators can fix typos, exit codes are
unchanged, and files are still written under their real names.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena import outcomes


SECRET = "sk-FAKE0sealprobe1234567890abcdef"
WITHHELD_PATH = cli.WITHHELD_SEAL_PATH
WITHHELD_SLOT = cli.WITHHELD_SLOT_VALUE
WITHHELD_OUTCOME = outcomes.WITHHELD_VALUE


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


def _holdout(tmp, name="holdout.json", cases=1):
    p = Path(tmp) / name
    p.write_text(json.dumps([{"id": i} for i in range(cases)]),
                 encoding="utf-8")
    return p


class SealErrorEchoTests(unittest.TestCase):
    def test_missing_credential_holdout_path_is_withheld(self):
        rc, out = _run(["seal", SECRET, "author", "1", "out.json"])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_PATH, out)
        self.assertNotIn(SECRET, out)

    def test_missing_clean_holdout_path_still_names_itself(self):
        rc, out = _run(["seal", "/nonexistent/holdout.json",
                        "author", "1", "out.json"])
        self.assertEqual(rc, 2)
        self.assertIn("/nonexistent/holdout.json", out)
        self.assertNotIn(WITHHELD_PATH, out)


class SealSuccessEchoTests(unittest.TestCase):
    def test_credential_author_round_and_out_path_withheld(self):
        with tempfile.TemporaryDirectory() as tmp:
            holdout = _holdout(tmp)
            out_path = Path(tmp) / f"{SECRET}.json"
            rc, out = _run(["seal", str(holdout), SECRET, "1",
                            str(out_path), "--round", SECRET])
            self.assertEqual(rc, 0)
            self.assertNotIn(SECRET, out)
            self.assertIn(WITHHELD_PATH, out)
            self.assertIn(WITHHELD_SLOT, out)
            # The manifest is still written under its real name,
            # with its real contents - only the console line is
            # screened.
            doc = json.loads(out_path.read_text(encoding="utf-8"))
            self.assertEqual(doc["author"], SECRET)

    def test_clean_success_line_still_names_values(self):
        with tempfile.TemporaryDirectory() as tmp:
            holdout = _holdout(tmp)
            out_path = Path(tmp) / "manifest.json"
            rc, out = _run(["seal", str(holdout), "alice", "1",
                            str(out_path)])
            self.assertEqual(rc, 0)
            self.assertIn("alice", out)
            self.assertIn(str(out_path), out)
            self.assertNotIn(WITHHELD_PATH, out)


class SealVerifyEchoTests(unittest.TestCase):
    def test_missing_credential_manifest_path_is_withheld(self):
        rc, out = _run(["seal-verify", SECRET, "holdout.json"])
        self.assertEqual(rc, 2)
        self.assertIn(WITHHELD_PATH, out)
        self.assertNotIn(SECRET, out)

    def test_missing_credential_holdout_path_is_withheld(self):
        with tempfile.TemporaryDirectory() as tmp:
            holdout = _holdout(tmp)
            manifest = Path(tmp) / "manifest.json"
            rc0, _ = _run(["seal", str(holdout), "alice", "1",
                           str(manifest)])
            self.assertEqual(rc0, 0)
            rc, out = _run(["seal-verify", str(manifest), SECRET])
            self.assertEqual(rc, 2)
            self.assertIn(WITHHELD_PATH, out)
            self.assertNotIn(SECRET, out)

    def test_missing_clean_paths_still_name_themselves(self):
        rc, out = _run(["seal-verify", "/nonexistent/manifest.json",
                        "/nonexistent/holdout.json"])
        self.assertEqual(rc, 2)
        self.assertIn("/nonexistent/manifest.json", out)
        self.assertNotIn(WITHHELD_PATH, out)

    def test_valid_reveal_still_verifies(self):
        with tempfile.TemporaryDirectory() as tmp:
            holdout = _holdout(tmp)
            manifest = Path(tmp) / "manifest.json"
            rc0, _ = _run(["seal", str(holdout), "alice", "1",
                           str(manifest)])
            self.assertEqual(rc0, 0)
            rc, out = _run(["seal-verify", str(manifest),
                            str(holdout)])
            self.assertEqual(rc, 0)
            self.assertIn("REVEAL VERIFIED", out)


class OutcomesEchoTests(unittest.TestCase):
    def _run_outcomes(self, argv):
        out_buf, err_buf = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out_buf), \
                contextlib.redirect_stderr(err_buf):
            with self.assertRaises(SystemExit) as ctx:
                outcomes.main(argv)
        return ctx.exception.code, out_buf.getvalue(), err_buf.getvalue()

    def test_credential_subcommand_choice_is_withheld(self):
        code, _, err = self._run_outcomes([SECRET])
        self.assertEqual(code, 2)
        self.assertIn(WITHHELD_OUTCOME, err)
        self.assertNotIn(SECRET, err)

    def test_credential_verdict_choice_is_withheld(self):
        code, _, err = self._run_outcomes(
            ["record", "a1", "wf", "model", SECRET])
        self.assertEqual(code, 2)
        self.assertIn(WITHHELD_OUTCOME, err)
        self.assertNotIn(SECRET, err)

    def test_clean_invalid_choice_still_names_itself(self):
        code, _, err = self._run_outcomes(["bogus-command"])
        self.assertEqual(code, 2)
        self.assertIn("bogus-command", err)
        self.assertNotIn(WITHHELD_OUTCOME, err)

    def test_credential_summary_filters_are_withheld(self):
        # The summary success path echoes its --workflow / --model
        # filters in the JSON result (reviewer finding on #258).
        with tempfile.TemporaryDirectory() as tmp:
            ledger = Path(tmp) / "ledger.jsonl"
            out_buf = io.StringIO()
            with contextlib.redirect_stdout(out_buf):
                rc = outcomes.main(
                    ["--ledger", str(ledger), "summary",
                     "--workflow", SECRET, "--model", SECRET])
            self.assertEqual(rc, 0)
            out = out_buf.getvalue()
            self.assertNotIn(SECRET, out)
            self.assertIn(WITHHELD_OUTCOME, out)

    def test_clean_summary_filters_still_name_themselves(self):
        with tempfile.TemporaryDirectory() as tmp:
            ledger = Path(tmp) / "ledger.jsonl"
            out_buf = io.StringIO()
            with contextlib.redirect_stdout(out_buf):
                rc = outcomes.main(
                    ["--ledger", str(ledger), "summary",
                     "--workflow", "support", "--model", "grok"])
            self.assertEqual(rc, 0)
            out = out_buf.getvalue()
            self.assertIn('"support"', out)
            self.assertIn('"grok"', out)
            self.assertNotIn(WITHHELD_OUTCOME, out)

    def test_credential_ledger_oserror_is_withheld(self):
        # A --ledger path whose parent is a regular file makes the
        # ledger construction raise an OSError embedding the path.
        with tempfile.TemporaryDirectory() as tmp:
            blocker = Path(tmp) / "blocker"
            blocker.write_text("x", encoding="utf-8")
            ledger = blocker / SECRET / "ledger.jsonl"
            code, _, err = self._run_outcomes(
                ["--ledger", str(ledger), "summary"])
            self.assertEqual(code, 2)
            self.assertIn("outcomes:", err)
            self.assertNotIn(SECRET, err)


if __name__ == "__main__":
    unittest.main()
