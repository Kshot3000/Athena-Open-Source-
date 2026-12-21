"""CLI-PLAYBOOK-1: deep playbook shape must be validated at load,
and eval/improve scoring must answer data errors at the CLI surface.

CLI-STARTUP-1 normalised playbook.json's OUTER shape only (a
non-object document, a non-dict "routes"). The deeper shape was
never checked, so a hand-edited data/playbook.json could load
cleanly at Agent construction and fail later, at scoring time:

- missing "routes" or missing "fallback_route": KeyError inside
  Playbook.route during evaluate_all;
- a route's keywords as an int (123): TypeError ('int' object is
  not iterable) inside route;
- a route's keywords as a plain string ("invoice"): NO error at
  all - route() iterates the string's characters, so a keyword
  "matches" when any single letter appears in the task; eval
  silently scores a corrupted playbook at rc 0;
- a keyword entry as an int: TypeError in route;
- "verify_routes" as an int: TypeError in needs_verification
  (demo's handle guard answered rc 2, eval/improve did not);
- "verify_routes" as a string or fallback_route as an int: silent
  substring / wrong-route behaviour at rc 0.

And one shape-VALID playbook still tracebacked improve: a routes
map holding only one route is well-formed, but the improver's
proposer indexes candidate["routes"][expected_route] for every
failed case, so a failure whose route is absent raises KeyError.

Observed 2026-11-19 in a scratch copy: eval and improve answered
the malformed shapes with uncaught tracebacks at rc 1 (eval rc 0
with wrong scores for the string shapes); demo already answered
rc 2 through its Agent.handle guard.

The fix: playbook.py validates the full shape at load and
normalises every malformed shape to ValueError (Agent construction
- already defended at the CLI surface by CLI-STARTUP-1's
_make_agent - then answers them); cli.py's eval and improve
branches additionally catch (ValueError, KeyError, TypeError)
around the scoring/cycle calls, so a route-time data error is one
error line + return 2, never a traceback (the CLI-OUTCOMES-1
belt-and-braces pattern). Improver/playbook APIs are otherwise
unchanged; valid paths are unchanged.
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

from athena import cli, models
from athena.playbook import Playbook

REAL_ROOT = Path(__file__).resolve().parent.parent

VALID_REGISTRY = {"version": 1, "default": None, "models": []}
NO_KEYS = {"ANTHROPIC_API_KEY": "", "XAI_API_KEY": "",
           "OPENAI_API_KEY": ""}

BASE = {"version": 1, "routes": {"finance": ["invoice"]},
        "verify_routes": [], "fallback_route": "research"}


def _playbook(data):
    text = data if isinstance(data, str) else json.dumps(data)
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "playbook.json"
        p.write_text(text)
        return Playbook(path=p)


class PlaybookDeepShapeTests(unittest.TestCase):
    """Playbook loading normalises deep shape errors to ValueError."""

    def test_missing_routes_is_value_error_not_key_error(self):
        data = {k: v for k, v in BASE.items() if k != "routes"}
        with self.assertRaises(ValueError):
            _playbook(data)

    def test_missing_fallback_route_is_value_error_not_key_error(self):
        data = {k: v for k, v in BASE.items() if k != "fallback_route"}
        with self.assertRaises(ValueError):
            _playbook(data)

    def test_non_string_fallback_route_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "fallback_route": 123})

    def test_empty_fallback_route_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "fallback_route": ""})

    def test_keywords_int_is_value_error_not_type_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "routes": {"finance": 123}})

    def test_keywords_string_is_value_error_not_silent_char_match(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "routes": {"finance": "invoice"}})

    def test_keyword_entry_int_is_value_error_not_type_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "routes": {"finance": [123]}})

    def test_verify_routes_int_is_value_error_not_type_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "verify_routes": 123})

    def test_verify_routes_string_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "verify_routes": "finance"})

    def test_verify_routes_entry_int_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "verify_routes": [123]})

    def test_valid_playbook_still_routes_and_verifies(self):
        pb = _playbook({**BASE, "verify_routes": ["finance"]})
        self.assertEqual(pb.route("send the invoice"), "finance")
        self.assertEqual(pb.route("anything else"), "research")
        self.assertTrue(pb.needs_verification("send the invoice"))
        self.assertFalse(pb.needs_verification("anything else"))

    def test_default_playbook_is_valid(self):
        pb = Playbook()
        self.assertEqual(pb.route("send the invoice"), "finance")


class _PlaybookRoot:
    """Temp repo root + registry, the test_cli_startup_data harness."""

    def __init__(self, test):
        self._tmp = tempfile.TemporaryDirectory()
        test.addCleanup(self._tmp.cleanup)
        base = Path(self._tmp.name)
        self.root = base / "root"
        (self.root / "council").mkdir(parents=True)
        (self.root / "data").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        shutil.copy(REAL_ROOT / "council" / "submissions.jsonl",
                    self.root / "council" / "submissions.jsonl")
        shutil.copy(REAL_ROOT / "data" / "playbook.json",
                    self.root / "data" / "playbook.json")
        (self.root / "data" / "lessons.jsonl").write_text("")
        self.registry = base / "models.json"
        self.registry.write_text(json.dumps(VALID_REGISTRY))

    def set_playbook(self, data):
        text = data if isinstance(data, str) else json.dumps(data)
        (self.root / "data" / "playbook.json").write_text(text)

    def run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "ROOT", self.root), \
                mock.patch.object(models, "registry_path",
                                  lambda: self.registry), \
                mock.patch.dict(os.environ, NO_KEYS):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()


class PlaybookCliTests(unittest.TestCase):
    def setUp(self):
        self.env = _PlaybookRoot(self)

    def assert_cli_error(self, argv, prefix):
        rc, out = self.env.run(argv)
        self.assertEqual(rc, 2, out)
        self.assertIn(prefix, out)
        self.assertNotIn("Traceback", out)

    def test_eval_missing_fallback_is_an_error_line(self):
        data = {k: v for k, v in BASE.items() if k != "fallback_route"}
        self.env.set_playbook(data)
        self.assert_cli_error(["eval"], "eval:")

    def test_eval_missing_routes_is_an_error_line(self):
        data = {k: v for k, v in BASE.items() if k != "routes"}
        self.env.set_playbook(data)
        self.assert_cli_error(["eval"], "eval:")

    def test_eval_keywords_int_is_an_error_line(self):
        self.env.set_playbook({**BASE, "routes": {"finance": 123}})
        self.assert_cli_error(["eval"], "eval:")

    def test_eval_keywords_string_is_an_error_line_not_a_score(self):
        self.env.set_playbook({**BASE, "routes": {"finance": "invoice"}})
        self.assert_cli_error(["eval"], "eval:")

    def test_improve_missing_fallback_is_an_error_line(self):
        data = {k: v for k, v in BASE.items() if k != "fallback_route"}
        self.env.set_playbook(data)
        self.assert_cli_error(["improve"], "improve:")

    def test_improve_keywords_int_is_an_error_line(self):
        self.env.set_playbook({**BASE, "routes": {"finance": 123}})
        self.assert_cli_error(["improve"], "improve:")

    def test_improve_route_absent_from_routes_is_an_error_line(self):
        # Shape-valid (one route, list of strings, string fallback),
        # but the train failures expect routes the map does not
        # hold; the proposer's KeyError must surface as a clean
        # error line, not a traceback.
        self.env.set_playbook({
            "version": 1,
            "routes": {"finance": ["invoice", "payment"]},
            "verify_routes": [], "fallback_route": "research"})
        self.assert_cli_error(["improve"], "improve:")

    def test_demo_keywords_int_is_an_error_line(self):
        self.env.set_playbook({**BASE, "routes": {"finance": 123}})
        self.assert_cli_error(["demo", "pay the invoice"], "demo:")

    # --- valid data: the pinned paths are unchanged ---

    def test_valid_eval_still_scores(self):
        rc, out = self.env.run(["eval"])
        self.assertEqual(rc, 0, out)
        self.assertIn("train: 12/12", out)

    def test_valid_improve_still_runs(self):
        rc, out = self.env.run(["improve"])
        self.assertEqual(rc, 0, out)
        self.assertIn("cycle 1:", out)
        self.assertIn("final:", out)


if __name__ == "__main__":
    unittest.main()
