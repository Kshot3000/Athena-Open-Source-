"""CLI-IO-1: CLI commands that take user-supplied file paths must
answer a bad path with a clean error line, never a traceback.

Observed 2026-11-18: `seal` on a missing holdout file raised an
uncaught FileNotFoundError; `seal-verify` did the same for missing
files, a JSONDecodeError for a malformed manifest, and a KeyError
for a manifest without the sealed hash; `eval-model-security
--json` raised IsADirectoryError on an unwritable target - after
the full battery had already run.

The fix converts at the CLI surface only (the CLI-ARGS-1 rule):
athena/sealed.py's raising API is unchanged, a genuine hash
mismatch still prints REVEAL FAILED and returns 1, and the valid
seal / seal-verify / --json paths still succeed.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.sealed import create_manifest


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


class SealFileErrorTests(unittest.TestCase):
    def test_seal_missing_holdout_is_clean_error(self):
        rc, out = _run(["seal", "/nonexistent/holdout.json", "alice",
                        "8", "/tmp/never-written-manifest.json"])
        self.assertEqual(rc, 2)
        self.assertIn("seal:", out)

    def test_seal_valid_path_still_works(self):
        with tempfile.TemporaryDirectory() as td:
            holdout = Path(td) / "holdout.json"
            # CLI-SEAL-VALUES-1: the CLI requires a count of at
            # least 1 (a manifest claiming 0 cases would be a lying
            # commitment record), so this valid-path pin seals a
            # 1-case holdout with its true count; the API-level
            # 0-count fixtures below are unaffected.
            holdout.write_text('[{"task": "x", "expected_route": "ops"}]')
            manifest = Path(td) / "manifest.json"
            rc, out = _run(["seal", str(holdout), "alice", "1",
                            str(manifest)])
            self.assertEqual(rc, 0)
            self.assertTrue(manifest.is_file())
            self.assertIn("sealed", out)


class SealVerifyFileErrorTests(unittest.TestCase):
    def test_missing_files_are_clean_error(self):
        rc, out = _run(["seal-verify", "/nonexistent/manifest.json",
                        "/nonexistent/holdout.json"])
        self.assertEqual(rc, 2)
        self.assertIn("seal-verify:", out)

    def test_malformed_manifest_is_clean_error(self):
        with tempfile.TemporaryDirectory() as td:
            bad = Path(td) / "manifest.json"
            bad.write_text("not json")
            holdout = Path(td) / "holdout.json"
            holdout.write_text("[]")
            rc, out = _run(["seal-verify", str(bad), str(holdout)])
            self.assertEqual(rc, 2)
            self.assertIn("seal-verify:", out)

    def test_manifest_without_hash_is_clean_error(self):
        with tempfile.TemporaryDirectory() as td:
            nokey = Path(td) / "manifest.json"
            nokey.write_text(json.dumps({"round": "X"}))
            holdout = Path(td) / "holdout.json"
            holdout.write_text("[]")
            rc, out = _run(["seal-verify", str(nokey), str(holdout)])
            self.assertEqual(rc, 2)
            self.assertIn("seal-verify:", out)

    def test_genuine_mismatch_still_returns_1(self):
        with tempfile.TemporaryDirectory() as td:
            holdout = Path(td) / "holdout.json"
            holdout.write_text("[]")
            manifest = Path(td) / "manifest.json"
            create_manifest(holdout, "alice", 0, manifest)
            other = Path(td) / "other.json"
            other.write_text("[1]")
            rc, out = _run(["seal-verify", str(manifest), str(other)])
            self.assertEqual(rc, 1)
            self.assertIn("REVEAL FAILED", out)

    def test_matching_reveal_still_returns_0(self):
        with tempfile.TemporaryDirectory() as td:
            holdout = Path(td) / "holdout.json"
            holdout.write_text("[]")
            manifest = Path(td) / "manifest.json"
            create_manifest(holdout, "alice", 0, manifest)
            rc, out = _run(["seal-verify", str(manifest), str(holdout)])
            self.assertEqual(rc, 0)
            self.assertIn("REVEAL VERIFIED", out)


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

    def test_unwritable_json_target_is_clean_error(self):
        with tempfile.TemporaryDirectory() as td:
            # A directory as the --json target: write_text raises
            # IsADirectoryError (an OSError).
            rc, out = self._run_json(td)
            self.assertEqual(rc, 2)
            self.assertIn("could not write --json file", out)

    def test_writable_json_target_still_works(self):
        with tempfile.TemporaryDirectory() as td:
            target = Path(td) / "raw.json"
            rc, out = self._run_json(str(target))
            self.assertEqual(rc, 0)
            self.assertIn("raw replies:", out)
            payload = json.loads(target.read_text())
            self.assertEqual(payload["model"], "stub-model")


if __name__ == "__main__":
    unittest.main()
