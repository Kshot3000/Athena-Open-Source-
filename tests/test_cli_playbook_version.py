"""CLI-PLAYBOOK-2: the playbook "version" field must be validated
at load - it is the one field CLI-PLAYBOOK-1's deep validation missed.

_validate_playbook checks routes, fallback_route and verify_routes to
their leaf types, but never "version". Version is not decoration: the
improver's proposer does arithmetic on it
(candidate["version"] = candidate.get("version", 1) + 1) and the
adoption lesson quotes it ("Playbook v{version} adopted"). Observed
2026-11-19 in a scratch copy:

- version as a string / list / dict / null loads cleanly at rc 0 and
  eval scores the playbook as healthy; improve then fails MID-CYCLE
  on the +1 arithmetic with a raw TypeError phrasing ("can only
  concatenate str (not \\"int\\") to str") that the CLI's
  belt-and-braces catch answers rc 2 without ever naming the
  malformed field;
- version as a float (1.5) is silently adopted - the cycle writes
  back version 2.5 and the lesson claims "Playbook v2.5 adopted";
- version as a bool (true) silently becomes 2 (True + 1) - bool is
  an int subclass but not a counter (the Lesson/Outcome/ModelSpec
  rule from JOURNAL-DEEP-1 / OUTCOMES-DEEP-1 / CLI-REGISTRY-1).

The fix: playbook.py validates "version" in _validate_playbook -
when present it must be a positive int (bool rejected), normalised
to ValueError at load like every other playbook shape error, so
_make_agent answers it at the CLI surface with the field named.
A MISSING version stays allowed: the improver explicitly defaults
it to 1 (propose_from_failures uses .get("version", 1)), so absence
is a handled shape, not corruption. Valid paths unchanged.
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


class PlaybookVersionShapeTests(unittest.TestCase):
    """Playbook loading normalises a malformed version to ValueError."""

    def test_version_string_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "version": "banana"})

    def test_version_list_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "version": [2]})

    def test_version_dict_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "version": {"v": 2}})

    def test_version_null_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "version": None})

    def test_version_float_is_value_error_not_silent_adoption(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "version": 1.5})

    def test_version_bool_is_value_error_not_a_counter(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "version": True})

    def test_version_zero_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "version": 0})

    def test_version_negative_is_value_error(self):
        with self.assertRaises(ValueError):
            _playbook({**BASE, "version": -3})

    def test_version_error_names_the_field(self):
        with self.assertRaises(ValueError) as ctx:
            _playbook({**BASE, "version": "banana"})
        self.assertIn("version", str(ctx.exception))

    def test_missing_version_still_loads(self):
        # The improver defaults a missing version to 1; absence is a
        # handled shape, not corruption.
        data = {k: v for k, v in BASE.items() if k != "version"}
        pb = _playbook(data)
        self.assertEqual(pb.route("send the invoice"), "finance")

    def test_int_versions_still_load(self):
        for v in (1, 2, 17):
            pb = _playbook({**BASE, "version": v})
            self.assertEqual(pb.data["version"], v)

    def test_data_constructor_also_validates_version(self):
        with self.assertRaises(ValueError):
            Playbook(data={**BASE, "version": "banana"})

    def test_valid_playbook_still_routes(self):
        pb = _playbook({**BASE, "verify_routes": ["finance"]})
        self.assertEqual(pb.route("send the invoice"), "finance")
        self.assertEqual(pb.route("anything else"), "research")


class _PlaybookRoot:
    """Temp repo root + registry, the test_cli_playbook_data harness."""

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


class PlaybookVersionCliTests(unittest.TestCase):
    def setUp(self):
        self.env = _PlaybookRoot(self)

    def assert_cli_error_naming_version(self, argv):
        rc, out = self.env.run(argv)
        self.assertEqual(rc, 2, out)
        self.assertIn("version", out)
        self.assertNotIn("Traceback", out)

    def test_eval_version_string_is_an_error_line_not_a_score(self):
        self.env.set_playbook({**BASE, "version": "banana"})
        self.assert_cli_error_naming_version(["eval"])

    def test_improve_version_string_is_an_error_line_naming_version(self):
        # Pre-fix this answered rc 2 only via the belt-and-braces
        # catch, with the raw TypeError phrasing and no field name;
        # at load time it must name "version".
        self.env.set_playbook({**BASE, "version": "banana"})
        self.assert_cli_error_naming_version(["improve"])

    def test_eval_version_float_is_an_error_line(self):
        self.env.set_playbook({**BASE, "version": 1.5})
        self.assert_cli_error_naming_version(["eval"])

    def test_demo_version_list_is_an_error_line(self):
        self.env.set_playbook({**BASE, "version": [2]})
        self.assert_cli_error_naming_version(["demo", "pay the invoice"])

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
