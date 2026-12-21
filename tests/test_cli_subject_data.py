"""CLI-SUBJECT-1: a missing or malformed lab subject must not
traceback the subject-scoring CLI commands.

Every subject-dependent branch in cli.py read lab/subject.py and
scored it with no error handling:

- eval-semantic / eval-adversarial / eval-triage /
  eval-semantic-hard do ``(ROOT / "lab" / "subject.py").read_text()``
  then ``run_subject(source, ...)``;
- eval-sealed-r1 does the same before its (already defended)
  holdout handling;
- lab passes the subject path to ``run_lab_cycle``, whose
  before-scoring (``subject_path.read_text()`` + ``_score_all``)
  sits OUTSIDE the try that protects candidate scoring - a
  candidate that cannot be scored is rejected with a lesson, but
  an incumbent subject that cannot be read or parsed crashes.

Observed 2026-11-19 in a scratch copy, all at rc 1 with a
traceback: subject file missing -> FileNotFoundError on all six
commands (both lab paths included); subject with a syntax error,
an empty subject, and a wrong-shaped subject (``KEYWORDS = 42``)
-> ValueError from parse_subject via run_subject / _score_all.

lab/subject.py is routing DATA by design (ARCHITECTURE: "Literal
routing data only"), rewritten by every adopted lab cycle and the
one file a hand edit or an interrupted adoption can leave broken
- exactly the class of file the CLI surface already defends for
the registry, playbook, board, submissions, outcomes and lessons
journals (CLI-STARTUP-1 / CLI-COUNCIL-4 / CLI-OUTCOMES-1 /
CLI-MEMORY-1). parse_subject already normalises its shape errors
to ValueError; nothing normalised the surface.

The fix: cli.py validates the subject once per subject-dependent
branch (read + parse_subject) inside the established CLI-surface
defence - an error line naming the command + return 2. The lab
cycle and the scorers re-read / re-parse the file themselves
(APIs unchanged); validation is the surface guard, not a new
loading path. Valid paths are unchanged.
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

REAL_ROOT = Path(__file__).resolve().parent.parent

VALID_REGISTRY = {"version": 1, "default": None, "models": []}
NO_KEYS = {"ANTHROPIC_API_KEY": "", "XAI_API_KEY": "",
           "OPENAI_API_KEY": ""}

EVAL_SUBJECT_COMMANDS = (
    ["eval-semantic"], ["eval-adversarial"], ["eval-triage"],
    ["eval-semantic-hard"], ["eval-sealed-r1"],
)


class _SubjectRoot:
    """A temp repo root with a controllable lab subject.

    Mirrors tests/test_cli_startup_data.py's harness: the data
    files the Agent needs live under the root, the registry lives
    outside it (package-relative in the real tree) and is patched
    to a temp empty registry, so Agent construction works offline.
    """

    def __init__(self, test):
        self._tmp = tempfile.TemporaryDirectory()
        test.addCleanup(self._tmp.cleanup)
        base = Path(self._tmp.name)
        self.root = base / "root"
        (self.root / "lab").mkdir(parents=True)
        (self.root / "council").mkdir(parents=True)
        (self.root / "data").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "data" / "playbook.json",
                    self.root / "data" / "playbook.json")
        (self.root / "data" / "lessons.jsonl").write_text("")
        (self.root / "council" / "submissions.jsonl").write_text("")
        self.registry = base / "models.json"
        self.registry.write_text(json.dumps(VALID_REGISTRY))
        self.subject = self.root / "lab" / "subject.py"
        self.set_subject((REAL_ROOT / "lab" / "subject.py").read_text())

    def set_subject(self, text):
        self.subject.write_text(text)

    def remove_subject(self):
        self.subject.unlink()

    def run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "ROOT", self.root), \
                mock.patch.object(models, "registry_path",
                                  lambda: self.registry), \
                mock.patch.dict(os.environ, NO_KEYS):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()


class MissingSubjectTests(unittest.TestCase):
    def setUp(self):
        self.env = _SubjectRoot(self)
        self.env.remove_subject()

    def assert_subject_error(self, argv):
        rc, out = self.env.run(argv)
        self.assertEqual(rc, 2, out)
        self.assertIn(f"{argv[0]}:", out)
        self.assertIn("lab subject", out)
        self.assertNotIn("Traceback", out)

    def test_missing_subject_eval_commands(self):
        for argv in EVAL_SUBJECT_COMMANDS:
            with self.subTest(argv=argv):
                self.assert_subject_error(argv)

    def test_missing_subject_lab(self):
        self.assert_subject_error(["lab"])

    def test_missing_subject_lab_candidate(self):
        candidate = REAL_ROOT / "proposals" / "claude_triage_v2.py"
        self.assert_subject_error(
            ["lab", "--candidate", str(candidate)])


class MalformedSubjectTests(unittest.TestCase):
    def setUp(self):
        self.env = _SubjectRoot(self)

    def assert_subject_error(self, argv):
        rc, out = self.env.run(argv)
        self.assertEqual(rc, 2, out)
        self.assertIn(f"{argv[0]}:", out)
        self.assertIn("lab subject", out)
        self.assertNotIn("Traceback", out)

    def test_syntax_error_subject_eval_commands(self):
        self.env.set_subject("this is not python (((\n")
        for argv in EVAL_SUBJECT_COMMANDS:
            with self.subTest(argv=argv):
                self.assert_subject_error(argv)

    def test_syntax_error_subject_lab(self):
        self.env.set_subject("this is not python (((\n")
        self.assert_subject_error(["lab"])

    def test_wrong_shape_subject_eval_semantic(self):
        self.env.set_subject("KEYWORDS = 42\n")
        self.assert_subject_error(["eval-semantic"])

    def test_wrong_shape_subject_lab(self):
        self.env.set_subject("KEYWORDS = 42\n")
        self.assert_subject_error(["lab"])

    def test_empty_subject_eval_adversarial(self):
        self.env.set_subject("")
        self.assert_subject_error(["eval-adversarial"])


class ValidSubjectTests(unittest.TestCase):
    """The pinned valid paths are unchanged."""

    def setUp(self):
        self.env = _SubjectRoot(self)

    def test_valid_eval_semantic_still_scores(self):
        rc, out = self.env.run(["eval-semantic"])
        self.assertEqual(rc, 0, out)
        self.assertIn("semantic/train: 12/12", out)

    def test_valid_eval_adversarial_still_scores(self):
        rc, out = self.env.run(["eval-adversarial"])
        self.assertEqual(rc, 0, out)
        self.assertIn("adversarial/train: 12/12", out)

    def test_valid_eval_triage_still_scores(self):
        rc, out = self.env.run(["eval-triage"])
        self.assertEqual(rc, 0, out)
        self.assertIn("triage/train: 12/12", out)

    def test_valid_eval_semantic_hard_still_scores(self):
        rc, out = self.env.run(["eval-semantic-hard"])
        self.assertEqual(rc, 0, out)
        self.assertIn("semantic-hard/train: 3/14", out)

    def test_valid_eval_sealed_r1_still_scores_train(self):
        rc, out = self.env.run(["eval-sealed-r1"])
        self.assertEqual(rc, 0, out)
        self.assertIn("sealed-r1/train: 3/12", out)
        self.assertIn("SEALED", out)

    def test_valid_lab_still_runs_a_cycle(self):
        rc, out = self.env.run(["lab"])
        self.assertEqual(rc, 0, out)
        self.assertIn("lab cycle 1:", out)


if __name__ == "__main__":
    unittest.main()
